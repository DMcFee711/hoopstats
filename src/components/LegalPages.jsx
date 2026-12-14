import { ArrowLeft } from 'lucide-react';

// NOTE: starter policy text for HoopStats. Review it (ideally with legal counsel)
// before relying on it, and confirm the contact address below.
const SUPPORT_EMAIL = 'support@gethoopstats.app';
const PRIVACY_UPDATED = 'December 14, 2026';
const TERMS_UPDATED = 'December 13, 2026';

const PRIVACY = [
  { h: 'Overview', p: ['HoopStats (gethoopstats.app) is a basketball stat tracker. This policy explains what information we collect, how it is used, and the choices you have.'] },
  { h: 'Information we collect', p: [
    'Account information: when you sign in with Google or with email and password, Firebase Authentication gives us your email address and a unique account ID. Google sign-in also includes your name. We never see or store your password.',
    'Your stats: the games, seasons, notes and video links you enter are stored in Google Cloud Firestore under your account.',
    'Billing information: if you buy a Gameday Pass, payment is handled by Stripe. We never see or store your card number. We store your Stripe customer ID, subscription ID, plan status and renewal date so we can unlock the feature.',
  ] },
  { h: 'Share links', p: ['Your stats are private to your account until you share your link. Anyone who has your share link (a URL containing your account ID) can view your games and stats in read-only form. Only you can edit them. Do not share the link with anyone you do not want to see your stats.'] },
  { h: 'How we use information', p: ['We use your information to sign you in, store and display your stats, provide the Gameday Pass, process subscription billing through Stripe, and keep the service secure. We do not sell your personal information and we do not show ads.'] },
  { h: 'Service providers', p: [
    'We use Google (Firebase Authentication and Cloud Firestore), Stripe (payments) and Vercel (hosting). These providers process data on our behalf under their own privacy and security terms.',
    'We use Vercel Web Analytics to count visits and app usage anonymously, without cookies and without collecting personal data.',
  ] },
  { h: 'Data retention and deletion', p: ['We keep your data while your account is active. To have your account data deleted, contact us using the address below and we will remove your stats and billing records, except where we must keep records for legal or tax reasons.'] },
  { h: "Children's privacy", p: ['HoopStats is used by players of all ages, but accounts are intended for parents, guardians, coaches and adult players. Children under 13 should use the app only with a parent or guardian, who manages the account. We do not knowingly collect information from children under 13 without parental involvement.'] },
  { h: 'Changes', p: ['We may update this policy from time to time. The date at the top shows when it was last changed.'] },
];

const TERMS = [
  { h: 'Acceptance', p: ['By using HoopStats (gethoopstats.app) you agree to these Terms of Service. If you do not agree, please do not use the service.'] },
  { h: 'The service', p: ['HoopStats lets you track basketball game statistics, view season averages, export data and share a read-only link. Core features are free for one player. Quick Tap live stat tracking, and tracking up to 3 players, require the paid Gameday Pass.'] },
  { h: 'Your account and content', p: ['You sign in with Google or with email and password, and you are responsible for activity on your account and for keeping your password private. You own the stats and notes you enter. You are responsible for what you share and for keeping your share link private if you do not want others to see your stats.'] },
  { h: 'Gameday Pass subscription', p: [
    'The Gameday Pass costs $4.99 USD per year (plus any applicable taxes) and unlocks Quick Tap live stat tracking. It also covers up to 3 players on one account, each with their own seasons. Only one player can be tracked per game.',
    'The $4.99 per year founding price stays the same for as long as the pass keeps renewing.',
    'It renews automatically each year until you cancel. You can cancel anytime from the Manage Pass button in the app, which opens the Stripe customer portal. After you cancel, you keep access until the end of the period you already paid for.',
    'Payments are processed by Stripe. Except where required by law, fees are non-refundable once a billing period has started; if you were charged in error, contact us and we will make it right.',
  ] },
  { h: 'Acceptable use', p: ['Do not misuse the service, attempt to access other users\' data, interfere with its operation, or use it for anything unlawful.'] },
  { h: 'Availability and changes', p: ['We work to keep HoopStats reliable, but the service is provided "as is" without warranties of any kind, and we may change or discontinue features. Please export your data regularly if it is important to you.'] },
  { h: 'Limitation of liability', p: ['To the fullest extent permitted by law, HoopStats is not liable for indirect or consequential damages, or for lost data, arising from your use of the service. Our total liability for any claim is limited to the amount you paid us in the 12 months before the claim.'] },
  { h: 'Changes to these terms', p: ['We may update these terms. If changes are material we will let you know in the app. Continuing to use HoopStats after a change means you accept the updated terms.'] },
];

const PAGES = {
  '/privacy': { title: 'Privacy Policy', sections: PRIVACY },
  '/terms': { title: 'Terms of Service', sections: TERMS },
};

const LegalPages = ({ path }) => {
  const page = PAGES[path];
  const other = path === '/privacy' ? { href: '/terms', label: 'Terms of Service' } : { href: '/privacy', label: 'Privacy Policy' };
  return (
    <div className="min-h-screen bg-slate-50 text-gray-800 font-sans">
      <div className="bg-slate-900 text-white">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <a href="/" className="flex items-center gap-1.5 text-sm font-bold text-orange-400 hover:text-orange-300"><ArrowLeft size={16} /> Back to HoopStats</a>
          <span className="text-xs text-slate-400">gethoopstats.app</span>
        </div>
      </div>
      <main className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-black text-slate-900">{page.title}</h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">Last updated {path === '/privacy' ? PRIVACY_UPDATED : TERMS_UPDATED}</p>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
          {page.sections.map((s) => (
            <section key={s.h}>
              <h2 className="text-lg font-bold text-slate-900 mb-2">{s.h}</h2>
              <div className="space-y-2">
                {s.p.map((t) => <p key={t} className="text-sm leading-relaxed text-slate-600">{t}</p>)}
              </div>
            </section>
          ))}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-2">Contact</h2>
            <p className="text-sm text-slate-600">Questions? Email <a className="text-orange-600 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
          </section>
        </div>
        <p className="text-center text-xs text-slate-400 mt-6">
          <a href={other.href} className="underline hover:text-slate-600">{other.label}</a>
        </p>
      </main>
    </div>
  );
};

export default LegalPages;
