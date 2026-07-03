export default function Terms() {
  const updated = "14 June 2026";
  return (
    <div className="container mx-auto px-4 py-16 max-w-3xl">
      <h1 className="text-4xl font-black mb-2">Terms &amp; Conditions</h1>
      <p className="text-muted-foreground mb-10">Last updated: {updated}</p>

      <div className="prose prose-sm dark:prose-invert max-w-none space-y-8 text-sm leading-relaxed">

        <section>
          <h2 className="text-xl font-bold mb-3">1. Acceptance of Terms</h2>
          <p>
            By accessing or using the One Pool platform at onepool.in ("Platform"), subscribing to any plan, or
            participating in any draw, you ("User") agree to be bound by these Terms &amp; Conditions ("Terms"),
            our Privacy Policy, and our Refund Policy. If you do not agree to these Terms, you must not use the
            Platform.
          </p>
          <p className="mt-2">
            These Terms constitute a legally binding agreement between you and One Pool ("Company", "we", "us",
            or "our") under the Information Technology Act, 2000 and all applicable Indian laws.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">2. Eligibility</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>You must be at least 18 years of age to use the Platform.</li>
            <li>You must be a resident of India or otherwise legally permitted to use the Platform from your jurisdiction.</li>
            <li>You must not be prohibited by any applicable law from participating in subscription-based reward programs.</li>
            <li>By registering, you represent and warrant that you meet all eligibility requirements.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">3. Nature of the Service</h2>
          <p>
            One Pool is a <strong>subscription-based community reward platform</strong>. Users pay a monthly
            subscription fee to receive daily draw tickets. A portion of the total subscription revenue collected
            is distributed as prizes among randomly selected ticket holders each day. This is <strong>not a
            lottery</strong> as defined under the Lotteries (Regulation) Act, 1998. It is a subscription service
            where prizes are a community benefit funded by subscription fees.
          </p>
          <p className="mt-2">
            The Platform is operated in good faith. However, we make no guarantee that any user will win any prize
            at any time. Odds of winning depend on the number of active tickets in the draw pool.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">4. Subscription Plans</h2>
          <p>We offer three paid subscription tiers:</p>
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm border rounded-lg overflow-hidden">
              <thead className="bg-muted/30">
                <tr>
                  <th className="text-left px-4 py-2 font-semibold">Plan</th>
                  <th className="text-right px-4 py-2 font-semibold">Price</th>
                  <th className="text-right px-4 py-2 font-semibold">Daily Tickets</th>
                </tr>
              </thead>
              <tbody>
                {[["Basic", "₹30/month", "1"], ["Standard", "₹99/month", "3"], ["Premium", "₹299/month", "10"]].map(([plan, price, tickets]) => (
                  <tr key={plan} className="border-t">
                    <td className="px-4 py-2">{plan}</td>
                    <td className="px-4 py-2 text-right">{price}</td>
                    <td className="px-4 py-2 text-right">{tickets}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            Subscriptions are billed monthly. Tickets are issued daily for the active draw pool as long as your
            subscription remains active. Unused tickets do not roll over between pools.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">5. Prize Pool and Distribution</h2>
          <p>
            Each day, the active prize pool is funded by a portion of all active subscription fees. Prizes are
            distributed as follows:
          </p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li><strong>Grand Winner (1 person):</strong> 20% of the total pool.</li>
            <li><strong>Runners-Up (5 persons):</strong> 20% of the total pool, split equally.</li>
            <li><strong>Micro Winners (up to 50 persons):</strong> 20% of the total pool, split equally.</li>
            <li><strong>Platform:</strong> 40% of the total pool, retained to fund operations, support, and growth.</li>
          </ul>
          <p className="mt-2">
            The draw is conducted by a server-side algorithm that performs a cryptographically randomised shuffle of
            all active tickets. Results are final and binding. We reserve the right to void a draw in the event of
            a verified system error and re-run the draw.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">6. Prize Payouts</h2>
          <p>
            Prize winnings will be credited to your account dashboard immediately after the draw. We will process
            bank transfers within 48 hours of the draw for verified accounts. To receive a payout, you must:
          </p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>Have a verified email address and complete account profile.</li>
            <li>Provide valid Indian bank account details or a UPI ID.</li>
            <li>Comply with any KYC (Know Your Customer) requirements we may introduce.</li>
          </ul>
          <p className="mt-2">
            Prizes are subject to applicable Indian taxes. As per the Finance Act, winnings from online games above
            ₹10,000 in a financial year may be subject to TDS (Tax Deducted at Source) at the applicable rate under
            the Income Tax Act, 1961. You are responsible for any additional tax obligations on your winnings.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">7. Bonus Tickets (Games)</h2>
          <p>
            Users may earn additional "bonus tickets" through daily activities on the Platform (Spin the Wheel,
            Daily Quiz, referrals). Bonus tickets are added to the current active draw pool and carry the same odds
            as subscription-issued tickets. Bonus tickets do not carry over to future pools.
          </p>
          <p className="mt-2">
            Each user may spin the wheel once per day and attempt the daily quiz once per day. Referral bonuses are
            credited once per successful referral. Attempts to manipulate, automate, or abuse the bonus ticket
            system will result in immediate account suspension.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">8. Referral Programme</h2>
          <p>
            Each user receives a unique referral code that they may share with others. When a new user creates an
            account and applies the referral code, the referrer receives 5 bonus tickets and the new user receives
            3 welcome bonus tickets. Referral codes may not be applied by the same user who generated them. Each
            user may apply one referral code only once (on a new account). Abuse of the referral programme (e.g.,
            creating multiple accounts) will result in forfeiture of bonuses and account suspension.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">9. Prohibited Conduct</h2>
          <p>You agree not to:</p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>Create multiple accounts to gain unfair advantages or abuse referral / bonus systems.</li>
            <li>Use automated bots, scripts, or other software to interact with the Platform.</li>
            <li>Attempt to hack, reverse-engineer, or circumvent any security feature of the Platform.</li>
            <li>Provide false identity or payment information.</li>
            <li>Engage in any activity that disrupts or interferes with the Platform's normal functioning.</li>
            <li>Use the Platform for any unlawful purpose under Indian law.</li>
          </ul>
          <p className="mt-2">
            We reserve the right to suspend or permanently ban accounts that violate these Terms, with or without
            prior notice, and to forfeit any accrued prizes associated with such accounts.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">10. Account Suspension and Termination</h2>
          <p>
            We may suspend or terminate your account at our sole discretion if we believe you have violated these
            Terms, engaged in fraudulent activity, or if required to do so by law. Upon termination:
          </p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>Your subscription will be cancelled immediately.</li>
            <li>Active and future tickets will be forfeited.</li>
            <li>Any pending prize payouts already confirmed will still be processed, unless the account was
            suspended for fraud or Terms violations.</li>
          </ul>
          <p className="mt-2">
            You may also terminate your account at any time by contacting support@onepool.in.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">11. Intellectual Property</h2>
          <p>
            All content on the Platform, including but not limited to text, graphics, logos, and software, is the
            property of One Pool or its licensors and is protected by applicable intellectual property laws. You
            may not copy, distribute, or create derivative works from any part of the Platform without our express
            written permission.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">12. Disclaimers and Limitation of Liability</h2>
          <p>
            The Platform is provided "as is" and "as available" without warranties of any kind, express or implied.
            We do not guarantee that the Platform will be uninterrupted, error-free, or that draws will always
            occur at the scheduled time.
          </p>
          <p className="mt-2">
            To the maximum extent permitted by applicable Indian law, our total liability for any claim arising out
            of or related to these Terms or your use of the Platform shall not exceed the subscription fees paid
            by you in the 3 months preceding the event giving rise to the claim.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">13. Indemnification</h2>
          <p>
            You agree to indemnify and hold harmless One Pool and its officers, employees, and agents from any
            claim, liability, loss, or expense (including reasonable legal fees) arising from your use of the
            Platform, your violation of these Terms, or your violation of any third-party rights.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">14. Modifications to Terms</h2>
          <p>
            We reserve the right to modify these Terms at any time. We will provide at least 7 days' notice of
            material changes via email or a prominent notice on the Platform. Your continued use of the Platform
            after the effective date of any changes constitutes your acceptance of the revised Terms.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">15. Governing Law and Dispute Resolution</h2>
          <p>
            These Terms are governed by and construed in accordance with the laws of India. Any dispute, claim, or
            controversy arising out of or relating to these Terms or the Platform shall first be attempted to be
            resolved amicably. If unresolved within 30 days, disputes shall be subject to the exclusive jurisdiction
            of competent courts in India.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">16. Contact</h2>
          <div className="bg-muted/50 rounded-lg p-4 text-sm">
            <p><strong>One Pool Support</strong></p>
            <p>Email: <a href="mailto:support@onepool.in" className="text-primary hover:underline">support@onepool.in</a></p>
          </div>
        </section>

      </div>
    </div>
  );
}
