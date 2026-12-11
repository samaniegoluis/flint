// Settings → Phone (mobile milestone 15, designs 29a–29d): pairing an iPhone with this
// vault through the server it syncs with, the paired phones, *Approve from this phone*
// (off by default, per phone) and unpairing. The core does the pairing; the link (which
// holds the pairing's one-time secret) reaches the page only from `phone_pair_start`,
// lives in this modal's state while it waits, and is never logged (DM-047).
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, on, toFlintError } from '../api/backend';
import type { PhonePairView, PhoneRow, PhoneStatus } from '../api/types';
import { useApp } from '../state/app';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { ContextMenu } from '../ui/ContextMenu';
import { qrCode } from '../lib/qr';
import { codeGroups, expiresIn, linkShort, pairFailed, pairedPhone } from '../lib/phone';
import { fmtDate, t } from '../i18n';
import { tr } from '../i18n/react';

/** The phone guide's part on a libcurl without WebSockets (29a4's button). */
const NO_WEBSOCKET_DOCS_URL = 'https://flint-2xk.pages.dev/guides/phone/#linux-and-libcurl';

/** How often the modal asks whether the phone answered. */
const POLL_MS = 1000;

export function PhoneSettings({ onConnectServer }: { onConnectServer: () => void }) {
  const { vault, fail } = useApp();
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const [pairing, setPairing] = useState(false);
  const [unpair, setUnpair] = useState<PhoneRow | null>(null);
  const reload = () => api.phoneStatus().then(setStatus).catch((e) => fail(toFlintError(e)));
  useEffect(() => { reload(); }, [vault?.path]);
  useEffect(() => on('phone:presence', () => { reload(); }), []);
  if (!status) return <h1 style={{ fontSize: 'var(--fs-xl)', fontWeight: 'var(--fw-semibold)' }}>{t('phone_settings.phone')}</h1>;
  const approve = (p: PhoneRow, v: boolean) => api.phoneApprove(p.device, v).then(reload).catch((e) => fail(toFlintError(e)));
  return (
    <div data-phone-settings>
      <h1 style={{ fontSize: 'var(--fs-xl)', fontWeight: 'var(--fw-semibold)' }}>{t('phone_settings.phone')}</h1>
      {!status.relay ? <NoWebSocket phones={status.phones} onUnpair={setUnpair} />
        : !status.server ? <NoServer vaultName={vault?.name ?? ''} onConnect={onConnectServer} />
        : status.phones.length === 0 ? <NothingPaired host={status.host} vaultName={vault?.name ?? ''} onPair={() => setPairing(true)} />
          : <PairedList status={status} onPair={() => setPairing(true)} onApprove={approve} onUnpair={setUnpair} />}
      {pairing && <PairModal onClose={() => { setPairing(false); reload(); }} />}
      {unpair && <UnpairConfirm phone={unpair} onCancel={() => setUnpair(null)}
        onUnpair={() => { const p = unpair; setUnpair(null); api.phoneUnpair(p.device).then(reload).catch((e) => fail(toFlintError(e))); }} />}
    </div>
  );
}

// 29a1
function NoServer({ vaultName, onConnect }: { vaultName: string; onConnect: () => void }) {
  return (
    <div className="panel col" style={{ padding: 'var(--sp-5)', gap: 'var(--sp-3)', marginTop: 'var(--sp-4)', maxWidth: 640 }} data-phone-no-server>
      <div className="row" style={{ gap: 'var(--sp-3)' }}><Icon name="cloud-off" className="faint" /><span className="strong">{t('phone_settings.needs_a_server')}</span></div>
      <p className="ph-p">{tr('phone_settings.no_server_body', { vault: <strong>{vaultName}</strong> })}</p>
      <div>
        <button type="button" className="btn btn-secondary" data-phone-connect onClick={onConnect}>
          <Icon name="cloud" size="sm" />{t('phone_settings.connect_a_server')}<span className="hint" style={{ marginLeft: 4 }}>{t('phone_settings.settings_vault')}</span>
        </button>
      </div>
    </div>
  );
}

// 29a4, 29a4b (milestone 108): this system's libcurl has no WebSocket support, so
// nothing is paired here and phones paired before can't reach this computer. They stay
// listed with their switches off; Unpair still works (it goes over plain HTTPS).
function NoWebSocket({ phones, onUnpair }: { phones: PhoneRow[]; onUnpair: (p: PhoneRow) => void }) {
  const { fail } = useApp();
  const [menu, setMenu] = useState<{ phone: PhoneRow; x: number; y: number } | null>(null);
  return (
    <>
      <div className="panel col" style={{ padding: 'var(--sp-5)', gap: 'var(--sp-3)', marginTop: 'var(--sp-4)', maxWidth: 640 }} data-phone-no-websocket>
        <div className="row" style={{ gap: 'var(--sp-3)' }}><Icon name="info" className="faint" /><span className="strong">{t('phone_settings.no_ws_title')}</span></div>
        <p className="ph-p">{t('phone_settings.no_ws_body')}</p>
        <p className="ph-p">{tr('phone_settings.no_ws_check', {
          command: <span className="mono">curl --version</span>, ws: <span className="mono">ws</span>, wss: <span className="mono">wss</span>,
        })}</p>
        <div>
          <button type="button" className="btn btn-secondary" data-phone-no-ws-docs onClick={() => { api.openUrl(NO_WEBSOCKET_DOCS_URL).catch((e) => fail(toFlintError(e))); }}>
            <Icon name="external" size="sm" />{t('phone_settings.no_ws_docs')}<span className="hint" style={{ marginLeft: 4 }}>{t('phone_settings.flint_docs')}</span>
          </button>
        </div>
      </div>
      {phones.length > 0 && (
        <>
          <div className="section-h" style={{ paddingTop: 'var(--sp-4)' }}>
            <h2>{t('phone_settings.paired_phones')}</h2>
            <span className="hint">{t('phone_settings.read_only_here')}</span>
          </div>
          <div className="panel col ph-list" data-phone-list>
            {phones.map((p) => (
              <div className="ph-row" key={p.device} data-phone-row={p.device}>
                <span className="ph-ic"><Icon name="phone" /></span>
                <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                  <span className="strong">{p.name}</span>
                  <span className="hint">{t('phone_settings.paired_on', { date: fmtDate(p.paired_at, { day: 'numeric', month: 'short', year: 'numeric' }) })} · <span className="mono">{p.short}</span></span>
                </div>
                <label className="row" style={{ gap: 'var(--sp-2)', fontSize: 'var(--fs-sm)', color: 'var(--text-disabled)' }}>
                  <button type="button" className="toggle" role="switch" aria-checked={false} disabled aria-disabled="true"
                    aria-label={t('phone_settings.approve_from_name', { name: p.name })} data-phone-approve={p.device} />
                  {t('phone_settings.approve_from_this_phone')}
                </label>
                <button type="button" className="icon-btn" aria-label={t('phone_settings.more_for', { name: p.name })} aria-haspopup="menu" data-phone-more={p.device}
                  onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ phone: p, x: r.right, y: r.bottom }); }}>
                  <Icon name="more" size="sm" />
                </button>
              </div>
            ))}
          </div>
          <span className="hint" style={{ marginTop: 'var(--sp-2)', display: 'block' }}>{t('phone_settings.no_ws_paired_hint')}</span>
          {menu && (
            <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}
              items={[{ label: t('phone_settings.unpair'), danger: true, run: () => { const p = menu.phone; setMenu(null); onUnpair(p); } }]} />
          )}
        </>
      )}
    </>
  );
}

// 29a2
function NothingPaired({ host, vaultName, onPair }: { host: string; vaultName: string; onPair: () => void }) {
  return (
    <div className="panel col" style={{ padding: 'var(--sp-5)', gap: 'var(--sp-4)', marginTop: 'var(--sp-4)', maxWidth: 680 }} data-phone-empty>
      <div className="col" style={{ gap: 'var(--sp-2)' }}>
        <span className="strong" style={{ fontSize: 'var(--fs-md)' }}>{t('phone_settings.answer_from_iphone')}</span>
        <p className="ph-p">{t('phone_settings.intro')}</p>
      </div>
      <ul className="ph-facts">
        <li><Icon name="shield" size="sm" className="faint" /><span>{t('phone_settings.fact_sealed')}</span></li>
        <li><Icon name="lock" size="sm" className="faint" /><span>{t('phone_settings.fact_no_vault')}</span></li>
        <li><Icon name="phone" size="sm" className="faint" /><span>{t('phone_settings.fact_each_phone')}</span></li>
      </ul>
      <div className="row ph-via">
        <Icon name="cloud" size="sm" className="faint" /><span className="hint">{t('phone_settings.through')}</span>
        <span className="mono" data-phone-host>{host}</span><span className="hint">{t('phone_settings.vaults_server', { vault: vaultName })}</span>
      </div>
      <div className="row" style={{ gap: 'var(--sp-3)' }}>
        <button type="button" className="btn btn-primary" data-phone-pair onClick={onPair}><Icon name="phone" size="sm" />{t('phone_settings.pair_a_phone')}</button>
        <span className="hint">{t('phone_settings.nothing_sent')}</span>
      </div>
    </div>
  );
}

// 29a3
function PairedList({ status, onPair, onApprove, onUnpair }: {
  status: PhoneStatus;
  onPair: () => void;
  onApprove: (p: PhoneRow, on: boolean) => void;
  onUnpair: (p: PhoneRow) => void;
}) {
  const [menu, setMenu] = useState<{ phone: PhoneRow; x: number; y: number } | null>(null);
  return (
    <>
      <p className="ph-p" style={{ marginTop: 'var(--sp-2)', maxWidth: 680 }}>{t('phone_settings.list_intro')}</p>
      <div className="section-h" style={{ paddingTop: 'var(--sp-4)' }}>
        <h2>{t('phone_settings.paired_phones')}</h2>
        <span className="hint">{tr('phone_settings.through_host', { host: <span className="mono">{status.host}</span> })}</span>
      </div>
      <div className="panel col ph-list" data-phone-list>
        {status.phones.map((p) => (
          <div className="ph-row" key={p.device} data-phone-row={p.device}>
            <span className="ph-ic"><Icon name="phone" /></span>
            <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
              <span className="strong">{p.name}</span>
              <span className="hint">{t('phone_settings.paired_on', { date: fmtDate(p.paired_at, { day: 'numeric', month: 'short', year: 'numeric' }) })} · <span className="mono">{p.short}</span></span>
            </div>
            <label className="row" style={{ gap: 'var(--sp-2)', fontSize: 'var(--fs-sm)' }}>
              <button type="button" className="toggle" role="switch" aria-checked={p.approve} aria-label={t('phone_settings.approve_from_name', { name: p.name })}
                data-phone-approve={p.device} onClick={() => onApprove(p, !p.approve)} />
              {t('phone_settings.approve_from_this_phone')}
            </label>
            <button type="button" className="icon-btn" aria-label={t('phone_settings.more_for', { name: p.name })} aria-haspopup="menu" data-phone-more={p.device}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ phone: p, x: r.right, y: r.bottom }); }}>
              <Icon name="more" size="sm" />
            </button>
          </div>
        ))}
      </div>
      <span className="hint" style={{ marginTop: 'var(--sp-2)', display: 'block' }}>{t('phone_settings.list_hint')}</span>
      <div className="row" style={{ gap: 'var(--sp-4)', marginTop: 'var(--sp-4)', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary" data-phone-pair onClick={onPair}><Icon name="plus" size="sm" />{t('phone_settings.pair_another_phone')}</button>
        {status.key_id && (
          <div className="row ph-fp">
            <Icon name="key" size="sm" className="faint" /><span className="hint">{t('phone_settings.this_computers_key')}</span>
            <span className="mono strong" data-phone-key-id>{status.key_id}</span><span className="hint">{t('phone_settings.same_on_phone')}</span>
          </div>
        )}
      </div>
      {menu && (
        <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}
          items={[{ label: t('phone_settings.unpair'), danger: true, run: () => { const p = menu.phone; setMenu(null); onUnpair(p); } }]} />
      )}
    </>
  );
}

// 29b
function PairModal({ onClose }: { onClose: () => void }) {
  const { fail } = useApp();
  const [view, setView] = useState<PhonePairView | null>(null);
  const [link, setLink] = useState('');
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState('');
  const doneRef = useRef(false);
  const start = () => {
    setView(null); setLink(''); setStartError('');
    api.phonePairStart().then((v) => { setView(v); setLink(v.link); })
      .catch((e) => { const err = toFlintError(e); setStartError(err.message); setView({ state: 'unreachable', link: '', expires: 0, code: '', name: '', device: '', host: '', error: err.message }); });
  };
  useEffect(() => { start(); }, []);
  const state = view?.state ?? '';
  useEffect(() => {
    if (state !== 'waiting') return;
    const id = setInterval(() => {
      setNow(Date.now());
      api.phonePairPoll().then((v) => {
        if (v.state && v.state !== 'waiting') { setView((old) => ({ ...v, host: v.host || old?.host || '' })); setLink(''); }
      }).catch(() => {});
    }, POLL_MS);
    return () => clearInterval(id);
  }, [state]);
  // Closing while it waits or shows the code cancels it on the server.
  const close = () => {
    if (!doneRef.current && (state === 'waiting' || state === 'answered')) api.phonePairCancel().catch(() => {});
    setLink('');
    onClose();
  };
  const match = () => {
    setBusy(true);
    api.phonePairConfirm().then((v) => { doneRef.current = true; setView({ ...v, name: v.name || view?.name || '' }); })
      .catch((e) => fail(toFlintError(e))).finally(() => setBusy(false));
  };
  const mismatch = () => api.phonePairMismatch().then((v) => setView({ ...v, state: 'mismatch' })).catch((e) => fail(toFlintError(e)));
  const copy = () => navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  const qr = useMemo(() => (link ? qrCode(link) : null), [link]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    if (state === 'answered' && !busy) { e.preventDefault(); match(); }
    else if (state === 'paired') { e.preventDefault(); close(); }
  };
  return (
    <Modal label={t('phone_settings.pair_a_phone')} onClose={close} width={600} top={92} scrimCloses={false}>
      <div onKeyDown={onKey} data-phone-pair-modal data-state={state}>
        <div className="modal-h">
          <Icon name="phone" className="faint" /><h2 className="grow">{t('phone_settings.pair_a_phone')}</h2>
          <button type="button" className="icon-btn" aria-label={t('phone_settings.close_esc')} onClick={close}><Icon name="x" size="sm" /></button>
        </div>
        <div className="modal-b" style={{ gap: 'var(--sp-4)' }}>
          {state === '' && <span className="row hint" style={{ gap: 6 }}><span className="mini-spin" aria-hidden="true" />{t('phone_settings.starting')}</span>}
          {state === 'waiting' && view && (
            <>
              <div className="row ph-pair" style={{ gap: 'var(--sp-5)', alignItems: 'flex-start' }}>
                <div className="nt-qr ph-qr" data-theme="light">
                  {qr && (
                    <svg className="nt-qr-code" viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width="180" height="180" shapeRendering="crispEdges" role="img" aria-label={t('phone_settings.qr_label')} data-phone-qr>
                      <path fill="currentColor" d={qr.path} />
                    </svg>
                  )}
                </div>
                <div className="col grow" style={{ gap: 'var(--sp-3)', minWidth: 0 }}>
                  <span className="strong">{t('phone_settings.waiting_for_phone')}</span>
                  <ol className="nt-steps ph-steps">
                    <li>{tr('phone_settings.step_open', { flint: <strong>Flint</strong> })}</li>
                    <li>{tr('phone_settings.step_tap', { pair: <strong>{t('phone_settings.pair_a_computer')}</strong> })}</li>
                    <li>{t('phone_settings.step_scan')}</li>
                  </ol>
                  <div className="row" style={{ gap: 'var(--sp-2)', minWidth: 0 }}>
                    <span className="nt-topic mono ph-link" title={link} data-phone-link>{linkShort(link)}</span>
                    <button type="button" className="btn btn-secondary btn-sm" data-phone-copy onClick={copy}><Icon name={copied ? 'check' : 'clip'} size="sm" />{copied ? t('notifications_settings.copied') : t('common.copy')}</button>
                  </div>
                  <span className="row hint" style={{ gap: 6 }} role="timer"><Icon name="clock" size="sm" />{tr('phone_settings.expires_in', { left: <span className="mono">{expiresIn(view.expires, now)}</span> })}</span>
                </div>
              </div>
              <span className="hint">{tr('phone_settings.link_works_once', { host: <span className="mono">{view.host}</span> })}</span>
            </>
          )}
          {state === 'answered' && view && (
            <div className="col" style={{ gap: 'var(--sp-3)', alignItems: 'center', textAlign: 'center', padding: 'var(--sp-2) 0' }}>
              <span className="row" style={{ gap: 'var(--sp-2)' }}><Icon name="phone" size="sm" className="faint" /><span className="strong" data-phone-name>{view.name}</span><span className="hint">{t('phone_settings.answered')}</span></span>
              <div className="ph-code mono" aria-label={t('phone_settings.code_label', { code: view.code })} data-phone-code={view.code}>
                {codeGroups(view.code).map((g, i) => <span key={i}>{g}</span>)}
              </div>
              <span style={{ fontSize: 'var(--fs-md)' }}>{t('phone_settings.same_code')}</span>
              <span className="hint" style={{ maxWidth: 420 }}>{t('phone_settings.check_every_digit')}</span>
            </div>
          )}
          {state === 'paired' && view && <PairedDone view={view} />}
          {pairFailed(state) && view && <PairFailure view={view} startError={startError} />}
        </div>
        <div className="modal-f">
          {state === 'waiting' && <><span className="row hint grow" style={{ gap: 6 }}><span className="mini-spin" aria-hidden="true" />{t('phone_settings.listening')}</span><button type="button" className="btn btn-ghost" onClick={close}>{t('common.cancel')}</button></>}
          {state === 'answered' && <><span className="grow" /><button type="button" className="btn btn-secondary danger-t" data-phone-mismatch onClick={mismatch}>{t('phone_settings.they_dont_match')}</button>
            <button type="button" className="btn btn-primary" data-phone-match disabled={busy} onClick={match}>{t('phone_settings.they_match')}<span className="kbd-in">↵</span></button></>}
          {state === 'paired' && <><span className="grow" /><button type="button" className="btn btn-primary" data-phone-done onClick={close}>{t('phone_settings.done')}<span className="kbd-in">↵</span></button></>}
          {pairFailed(state) && <><span className="grow" /><button type="button" className="btn btn-ghost" onClick={close}>{t('phone_settings.close')}</button>
            <button type="button" className="btn btn-primary" data-phone-retry onClick={start}>{t('phone_settings.try_again')}</button></>}
          {state === '' && <><span className="grow" /><button type="button" className="btn btn-ghost" onClick={close}>{t('common.cancel')}</button></>}
        </div>
      </div>
    </Modal>
  );
}

// 29b3
function PairedDone({ view }: { view: PhonePairView }) {
  const { fail } = useApp();
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  useEffect(() => { api.phoneStatus().then(setStatus).catch(() => {}); }, []);
  const phone = pairedPhone(status?.phones ?? [], view.device);
  const toggle = () => { if (phone) api.phoneApprove(phone.device, !phone.approve).then(() => api.phoneStatus().then(setStatus)).catch((e) => fail(toFlintError(e))); };
  return (
    <>
      <div className="col" style={{ gap: 'var(--sp-3)', alignItems: 'center', textAlign: 'center', padding: 'var(--sp-3) 0 var(--sp-1)' }} data-phone-paired>
        <span className="ph-ok" aria-hidden="true"><Icon name="check" /></span>
        <span className="strong" style={{ fontSize: 'var(--fs-md)' }}>{t('phone_settings.name_is_paired', { name: view.name })}</span>
        <span className="hint">{tr('phone_settings.paired_through', { date: fmtDate(Date.now(), { day: 'numeric', month: 'short', year: 'numeric' }), host: <span className="mono">{view.host}</span> })}</span>
      </div>
      <div className="panel row" style={{ padding: 'var(--sp-3) var(--sp-4)', gap: 'var(--sp-3)' }}>
        <label className="row grow" style={{ gap: 'var(--sp-3)', fontSize: 'var(--fs-sm)' }}>
          <button type="button" className="toggle" role="switch" aria-checked={!!phone?.approve} aria-label={t('phone_settings.approve_from_this_phone')} disabled={!phone} data-phone-done-approve onClick={toggle} />
          {t('phone_settings.approve_from_this_phone')}
        </label>
        <span className="hint">{phone?.approve ? t('phone_settings.on_now') : t('phone_settings.off_later')}</span>
      </div>
    </>
  );
}

// 29b4
function PairFailure({ view, startError }: { view: PhonePairView; startError: string }) {
  const [line, hint] = view.state === 'expired' ? [t('phone_settings.fail_expired'), t('phone_settings.fail_expired_hint')]
    : view.state === 'refused' ? [t('phone_settings.fail_refused'), t('phone_settings.fail_refused_hint')]
      : view.state === 'mismatch' ? [t('phone_settings.fail_mismatch'), t('phone_settings.fail_mismatch_hint')]
        : [view.host ? t('phone_settings.fail_unreachable', { host: view.host, why: shortWhy(view.error || startError) }) : (view.error || startError), t('phone_settings.fail_unreachable_hint')];
  return (
    <div className="row ph-pair" style={{ gap: 'var(--sp-5)', alignItems: 'flex-start' }} data-phone-failure={view.state}>
      <div className="nt-qr nt-qr-empty ph-qr" aria-hidden="true"><Icon name="phone" className="faint" /></div>
      <div className="col grow" style={{ gap: 'var(--sp-3)', minWidth: 0 }}>
        <span className="row nt-status danger-t" role="alert" style={{ alignItems: 'flex-start' }}><Icon name="alert" size="sm" /><span>{line}</span></span>
        <span className="hint" style={{ lineHeight: 1.5 }}>{hint}</span>
      </div>
    </div>
  );
}

/** "timed out" from a core message such as "cannot reach … at host: timed out". */
function shortWhy(message: string): string {
  const i = message.lastIndexOf(': ');
  return i >= 0 ? message.slice(i + 2) : message;
}

// 29c1
function UnpairConfirm({ phone, onCancel, onUnpair }: { phone: PhoneRow; onCancel: () => void; onUnpair: () => void }) {
  return (
    <Modal label={t('phone_settings.unpair_q', { name: phone.name })} onClose={onCancel} width={380} top={220}>
      <div data-phone-unpair-confirm>
        <div className="modal-b" style={{ gap: 'var(--sp-3)', paddingTop: 'var(--sp-4)' }}>
          <div className="row" style={{ gap: 'var(--sp-2)' }}><Icon name="phone" size="sm" className="danger-t" /><span className="strong">{t('phone_settings.unpair_q', { name: phone.name })}</span></div>
          <span className="hint" style={{ lineHeight: 1.5 }}>{t('phone_settings.unpair_body')}</span>
        </div>
        <div className="modal-f">
          <span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={onCancel}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-danger" data-phone-unpair onClick={onUnpair}>{t('phone_settings.unpair')}</button>
        </div>
      </div>
    </Modal>
  );
}
