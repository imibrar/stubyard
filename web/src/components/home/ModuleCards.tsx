import { Link } from 'react-router-dom';
import { Icon } from '../people';
import { useProject } from '../../context';
import { findModule, type ModuleId } from '../../modules';
import { visibleProviderCounts } from '../../nav';

/** A small home card for a module with no card of its own: one number, what it counts, and a link to the section. */
function ModuleCard({ module, value, what, to, cta, empty }: { module: ModuleId; value: number; what: string; to: string; cta: string; empty?: { text: string; to: string; cta: string } }) {
  const m = findModule(module);
  const id = `ov-mod-${module}-h`;
  return (
    <section className="card ov-mod-card" aria-labelledby={id}>
      <div className="card-head">
        <h2 id={id} className="row nowrap">
          {m && <Icon name={m.icon} size={15} />} {m?.label ?? module}
        </h2>
        <Link to={to} className="small">
          {cta} →
        </Link>
      </div>
      <div className="plan-body">
        {value === 0 && empty ? (
          <div className="ov-mod-empty">
            <p className="small muted">{empty.text}</p>
            <Link to={empty.to} className="btn sm">
              {empty.cta}
            </Link>
          </div>
        ) : (
          <p className="ov-mod-value">
            <strong>{value.toLocaleString()}</strong> <span className="muted small">{what}</span>
          </p>
        )}
      </div>
    </section>
  );
}

/** Payments: the gateways set up, with links to the payments and the gateway list. */
export function PaymentsCard() {
  const { slug, overview } = useProject();
  const n = visibleProviderCounts(overview)?.payments ?? 0;
  return (
    <ModuleCard
      module="payments"
      value={n}
      what={`gateway${n === 1 ? '' : 's'} running`}
      to={`/p/${slug}/payments`}
      cta="Payments"
      empty={{ text: 'No payment gateway yet. Add a fake Stripe, PayPal, HyperPay, Moyasar… and point your checkout at it.', to: `/p/${slug}/providers/payments`, cta: 'Add gateway' }}
    />
  );
}

/** Authenticator (2FA): the number of TOTP keys. */
export function AuthenticatorCard() {
  const { slug, overview } = useProject();
  const n = overview.authenticators.length;
  return (
    <ModuleCard
      module="twofa"
      value={n}
      what={`authenticator key${n === 1 ? '' : 's'}`}
      to={`/p/${slug}/authenticator`}
      cta="Authenticator"
      empty={{ text: 'No authenticator keys yet. Add a TOTP secret to get live 2FA codes.', to: `/p/${slug}/authenticator`, cta: 'Add key' }}
    />
  );
}

/** LLM mocks: the LLM APIs set up. */
export function LlmCard() {
  const { slug, overview } = useProject();
  const n = visibleProviderCounts(overview)?.llm ?? 0;
  return (
    <ModuleCard
      module="llm"
      value={n}
      what={`LLM API${n === 1 ? '' : 's'}`}
      to={`/p/${slug}/llm`}
      cta="LLM mocks"
      empty={{ text: 'No LLM API yet. Add a fake OpenAI, Anthropic or Gemini endpoint.', to: `/p/${slug}/providers/llm`, cta: 'Add LLM API' }}
    />
  );
}
