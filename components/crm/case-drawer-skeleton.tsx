import s from './loading.module.css';

export default function CaseDrawerSkeleton({ fieldsOnly = false }: { fieldsOnly?: boolean }) {
  return (
    <div role="status">
      <span className={s.srOnly}>Loading application details</span>
      <div className={s.drawerSkeleton} aria-hidden="true">
        {!fieldsOnly && (
          <>
            <div className={s.drawerIdentity}>
              <i className={s.drawerAvatar} />
              <div>
                <i className={s.drawerName} />
                <i className={s.drawerMetadata} />
              </div>
            </div>
            <div className={s.drawerActions}>
              <i />
              <i />
            </div>
            <div className={s.drawerBadges}>
              <i />
              <i />
              <i />
            </div>
            <div className={s.drawerTabs}>
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </>
        )}
        <i className={s.drawerSectionTitle} />
        <div className={s.drawerFields}>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index}>
              <i />
              <i />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
