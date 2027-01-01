import { productionMode } from '../preeval/production';
import { accountForOffice, safeSegment, type Office, type ApplicationKind, DocumentError } from './shared';

export type DocumentIdentity = {
  id: string; kind: ApplicationKind; office: Office; fullName: string;
  folderKey: string; submittedAt: string; legacyFolderKey?: string; legacyFormal?: true; legacyPreEvaluation?: true; canUpload?: boolean;
};
export type Location = { office: Office; path: string };
export type DocumentStorage = { write: Location; reads: Location[]; archivePath: string | null };
const environmentRoot = () => productionMode() ? 'AET2026' : 'WebsitesDev';

// Strip only trailing ASCII spaces. Tabs and other control characters must still fail validation.
export function trimLegacyNameSpaces(name: string) {
  return name.replace(/ +$/, '');
}

const bostonRoot = '/AET/Boston';
export function officeFolder(office: Office, kind: ApplicationKind = 'evaluation') {
  if (accountForOffice(office) === 'AET_App_East') {
    return office === 'New York' && kind === 'evaluation' ? '/AET/New York' : bostonRoot;
  }
  return `/Team Files/${environmentRoot()}/${office}`;
}

// Recognize previously saved East locations when reading existing records.
export function storedFolderPrefix(office: Office, path: string) {
  const current = officeFolder(office) + '/';
  if (path.startsWith(current)) return current;
  if (office === 'New York' && path.startsWith(bostonRoot + '/')) return bostonRoot + '/';
  const previous = `/${environmentRoot()}/${office}/`;
  if (accountForOffice(office) === 'AET_App_East' && path.startsWith(previous)) return previous;
}
export const archiveRoot = '/Team Files/AET ALL Offices/AET Services/2-Foreign Credential Evaluation';
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function applicationFolder(context: DocumentIdentity) {
  safeSegment(context.id);
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(context.id)) throw new DocumentError('invalid');
  // Historical applications keep the original portal's office roots in every environment.
  const root = context.legacyFormal || context.legacyPreEvaluation
    ? (accountForOffice(context.office) === 'AET_App_East' ? '/WebsitesDev/' : '/Team Files/WebsitesDev/') + context.office
    : officeFolder(context.office, context.kind);
  return `${root}/${safeSegment(`${context.fullName} - ${context.id}`)}`;
}
export function initialStorage(context: DocumentIdentity): DocumentStorage {
  const write = { office: context.office, path: applicationFolder(context) };
  const reads = [write];
  if (context.legacyFormal && context.fullName.endsWith(' ')) {
    const fullName = trimLegacyNameSpaces(context.fullName);
    reads.push({ office: context.office, path: applicationFolder({ ...context, fullName }) });
  }
  if (context.kind === 'pre-evaluation' && context.legacyFolderKey) {
    const root = context.legacyPreEvaluation ? '/Team Files/WebsitesDev/Miami' : officeFolder('Miami');
    reads.push({ office: 'Miami', path: `${root}/${safeSegment(`${context.fullName} - ${context.legacyFolderKey}`)}` });
  }
  let archivePath = null;
  if (context.office === 'Los Angeles') {
    const date = /^(\d{4})-(\d{2})-\d{2}/.exec(context.submittedAt);
    if (!date || !months[Number(date[2]) - 1]) throw new DocumentError('invalid');
    archivePath = `${archiveRoot}/${date[1]}/${months[Number(date[2]) - 1]}/${safeSegment(`${context.fullName} - ${context.id}`)}`;
  }
  return { write, reads, archivePath };
}
export function validateStorage(storage: DocumentStorage, id: string) {
  for (const location of [storage.write, ...storage.reads]) {
    const prefix = storedFolderPrefix(location.office, location.path);
    if (!prefix) throw new DocumentError('access', 403);
    safeSegment(location.path.slice(prefix.length));
  }
  if (!storage.write.path.endsWith(` - ${id}`) || !storage.reads.some(r => r.path === storage.write.path && r.office === storage.write.office)) throw new DocumentError('access', 403);
  const previous = storedFolderPrefix(storage.write.office, storage.write.path)!;
  const current = officeFolder(storage.write.office) + '/';
  if (previous === current || previous === bostonRoot + '/') return storage;
  const write = { office: storage.write.office, path: current + storage.write.path.slice(previous.length) };
  return { ...storage, write, reads: [write, ...storage.reads.filter(r => r.office !== write.office || r.path !== write.path)] };
}
