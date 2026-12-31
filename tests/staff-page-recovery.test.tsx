import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {AppError} from '../lib/preeval/domain';
vi.mock('server-only',()=>({}));
const m=vi.hoisted(()=>({session:vi.fn(),redirect:vi.fn((url:string)=>{throw new Error('redirect:'+url);})}));
vi.mock('next/navigation',()=>({redirect:m.redirect}));
vi.mock('../lib/staff/session',()=>({staffSession:m.session}));
vi.mock('../lib/preeval/auth',()=>({session:m.session}));
vi.mock('../components/staff/unavailable',()=>({default:()=>null}));
vi.mock('../components/staff/auth-form',()=>({default:()=>null}));
vi.mock('../components/preeval/shell',()=>({default:()=>null}));
vi.mock('../components/crm/workspace',()=>({default:()=>null}));
import Login from '../app/[locale]/admin/login/page';
import Workspace from '../app/[locale]/admin/CRM/page';
import Calculator from '../app/[locale]/admin/gpa-calculator/page';
import AvaPage from '../app/[locale]/admin/ava/page';
import Unavailable from '../components/staff/unavailable';
beforeEach(()=>vi.clearAllMocks());
it.each([undefined, 'false', 'true'])('passes the production historical link choice to CRM for %s', async flag => {
  vi.stubEnv('VERCEL_ENV', 'production').stubEnv('PUBLIC_EVALUATION_LINKS_ENABLED', flag);
  try {
    m.session.mockResolvedValue({role:'admin',staffRole:'admin',email:'staff@example.invalid'});
    const page = await Workspace({searchParams:Promise.resolve({})});
    expect(page.props.legacyStatusLinks).toBe(flag !== 'true');
  } finally {
    vi.unstubAllEnvs();
  }
});
describe.each([['login',Login],['workspace',Workspace]] as const)('%s service recovery',(name,Page)=>{
  it('renders a retry state instead of a crash or sign-out on a membership outage',async()=>{
    m.session.mockRejectedValue(new AppError('service_unavailable',503));
    const result=await Page({searchParams:Promise.resolve({})});
    expect(result.type).toBe(Unavailable);expect(m.redirect).not.toHaveBeenCalled();
  });
  it('does not conceal an unexpected programming failure',async()=>{
    const error=new Error('Unexpected failure');m.session.mockRejectedValue(error);
    await expect(Page({searchParams:Promise.resolve({})})).rejects.toBe(error);
  });
});
it('retains sign-in requirements when the session is absent',async()=>{
  m.session.mockResolvedValue(null);
  await expect(Workspace({searchParams:Promise.resolve({})})).rejects.toThrow('redirect:/admin/login');
});

it('checks the active Tech membership for the Ava page and each sidebar entry', async () => {
  const params = { searchParams: Promise.resolve({}) };
  m.session.mockResolvedValue(null);
  await expect(AvaPage()).rejects.toThrow('redirect:/admin/login?redirect=/admin/ava');
  m.session.mockResolvedValue({ role: 'admin', staffRole: 'admin', email: 'other@meiyugroup.org' });
  await expect(AvaPage()).rejects.toThrow('redirect:/admin/CRM');
  expect((await Workspace(params)).props.canAccessAva).toBe(false);
  expect((await Calculator()).props.canAccessAva).toBe(false);
  m.session.mockResolvedValue({ role: 'admin', email: 'tech@meiyugroup.org' });
  expect((await AvaPage()).props.canAccessAva).toBe(true);
  expect((await Workspace(params)).props.canAccessAva).toBe(true);
  expect((await Calculator()).props.canAccessAva).toBe(true);
  m.session.mockRejectedValue(new AppError('service_unavailable', 503));
  expect((await AvaPage()).type).toBe(Unavailable);
});

it('returns staff to the independent GPA tool after sign-in', async () => {
  m.session.mockResolvedValue(null);
  await expect(Calculator()).rejects.toThrow('redirect:/admin/login?redirect=/admin/gpa-calculator');
  m.session.mockResolvedValue({role: 'admin', email: 'other@meiyugroup.org'});
  expect((await Calculator()).props.canAccessTest).toBe(false);
  m.session.mockResolvedValue({role: 'admin', email: 'tech@meiyugroup.org'});
  expect((await Calculator()).props.canAccessTest).toBe(true);
});

afterEach(()=>vi.unstubAllEnvs());
it.each(['true','false',undefined])('passes the email gallery visibility to CRM for flag %s',async value=>{
  vi.stubEnv('EMAIL_PREVIEW_ENABLED',value);m.session.mockResolvedValue({role:'admin'});
  const page=await Workspace({searchParams:Promise.resolve({})});
  expect(page.props.emailPreviewEnabled).toBe(value==='true');
});

it.each(['production','preview','development'])('keeps Test private on %s', async env => {
  vi.stubEnv('VERCEL_ENV',env);
  m.session.mockResolvedValue({role:'admin',staffRole:'admin',email:'other@meiyugroup.org'});
  const page=await Workspace({searchParams:Promise.resolve({view:'formal'})});
  expect(page.props).toMatchObject({canAccessTest:false,initialView:'formal',preview:false});
  await expect(Workspace({searchParams:Promise.resolve({source:'preview'})})).rejects.toThrow('redirect:/admin/CRM');
  expect(m.redirect).toHaveBeenCalledWith('/admin/CRM');
});

it('opens Test on the dedicated Preview host from the Production sidebar', async () => {
  vi.stubEnv('VERCEL_ENV', 'production');
  m.session.mockResolvedValue({role: 'admin', email: 'tech@meiyugroup.org'});
  await expect(Workspace({searchParams: Promise.resolve({source: 'preview'})})).rejects.toThrow('redirect:');
  const destination = new URL(m.redirect.mock.calls[0][0]);
  expect(destination.origin).toBe('https://aet-main-preview-meiyutechs-projects.vercel.app');
  expect(destination.pathname).toBe('/admin/login');
  expect(destination.searchParams.get('redirect')).toBe('/admin/CRM?source=preview');
});

it('keeps Test selected through staff sign-in on Preview', async () => {
  vi.stubEnv('VERCEL_ENV', 'preview');
  const params = {searchParams: Promise.resolve({source: 'preview'})};
  m.session.mockResolvedValue(null);
  await expect(Workspace(params)).rejects.toThrow('redirect:/admin/login?');
  const login = new URL(m.redirect.mock.calls[0][0], 'https://preview.example');
  const returnTo = login.searchParams.get('redirect')!;
  m.session.mockResolvedValue({role: 'admin', email: 'Tech@MeiyuGroup.org'});
  await expect(Login({searchParams: Promise.resolve({redirect: returnTo})})).rejects.toThrow('redirect:/admin/CRM?source=preview');
  expect((await Workspace(params)).props).toMatchObject({canAccessTest:true,preview:true});
});
