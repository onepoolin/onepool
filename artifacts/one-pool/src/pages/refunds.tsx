export default function Refunds() {
  const updated = "14 June 2026";
  return (
    <div className="container mx-auto px-4 py-16 max-w-3xl">
      <h1 className="text-4xl font-black mb-2">Refund Policy</h1>
      <p className="text-muted-foreground mb-10">Last updated: {updated}</p>

      <div className="prose prose-sm dark:prose-invert max-w-none space-y-8 text-sm leading-relaxed">

        <section>
          <h2 className="text-xl font-bold mb-3">1. Overview</h2>
          <p>
            This Refund Policy applies to all subscription purchases made on the One Pool platform (onepool.in).
            Please read this policy carefully before subscribing. By making a purchase, you acknowledge and agree
            to the terms of this policy.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">2. Subscription Fees</h2>
          <p>
            One Pool offers monthly subscription plans (Basic at ₹30, Standard at ₹99, Premium at ₹299). These
            are charged at the time of subscription and renew monthly. Subscription fees are used to fund the daily
            prize pool and platform operations.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">3. General No-Refund Policy</h2>
          <p>
            <strong>Subscription fees are generally non-refundable.</strong> Once your payment is processed and
            your daily tickets begin being issued, the subscription period has commenced and the service has been
            delivered. We do not offer pro-rated refunds for unused days in a billing period.
          </p>
          <p className="mt-2">
            This is consistent with standard practice for digital subscription services and is disclosed clearly
            before you subscribe.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">4. Exceptions — When Refunds May Be Issued</h2>
          <p>We will issue a full refund in the following limited circumstances:</p>
          <ul className="list-disc pl-5 space-y-2 mt-2">
            <li>
              <strong>Technical failure at the time of subscription:</strong> if a payment was processed but your
              account was not upgraded (e.g., due to a payment gateway error), we will either correct the account
              or issue a full refund.
            </li>
            <li>
              <strong>Duplicate charge:</strong> if you were charged more than once for the same subscription
              period due to a technical error, we will refund the duplicate amount.
            </li>
            <li>
              <strong>Platform unavailability:</strong> if the Platform was completely inaccessible for 7
              consecutive days or more during your paid subscription period due to our fault (not including
              scheduled maintenance or force majeure events), we will issue a pro-rated refund for the affected
              period.
            </li>
            <li>
              <strong>Unauthorised charge:</strong> if you believe a charge was made to your payment method without
              your authorisation, please contact us immediately. We take fraud claims seriously and will investigate
              promptly.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">5. How to Request a Refund</h2>
          <p>To request a refund under one of the eligible circumstances above:</p>
          <ol className="list-decimal pl-5 space-y-2 mt-2">
            <li>Email us at <a href="mailto:support@onepool.in" className="text-primary hover:underline">support@onepool.in</a> with the subject line "Refund Request".</li>
            <li>Include your registered email address, the date of the charge, and a brief description of the reason for the refund request.</li>
            <li>Attach any relevant screenshots or transaction references if available.</li>
          </ol>
          <p className="mt-2">
            We will acknowledge your request within 2 business days and respond with a decision within 7 business
            days.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">6. Refund Processing Timeline</h2>
          <p>
            Approved refunds will be processed back to your original payment method. Processing times depend on
            your bank or payment provider:
          </p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>Credit / Debit card: 5–10 business days</li>
            <li>UPI: 2–5 business days</li>
            <li>Net banking: 3–7 business days</li>
          </ul>
          <p className="mt-2">
            If you do not see the refund after the above timeframe, please check with your bank before contacting us.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">7. Prize Winnings</h2>
          <p>
            Prize winnings are not subject to this Refund Policy. Once a draw result is confirmed and a prize is
            credited to your account, it is available for payout. Prize winnings will not be reversed except in
            the case of a verified system error or fraudulent win (e.g., a winning ticket associated with an
            account found to be in violation of our Terms &amp; Conditions).
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">8. Cancellation vs. Refund</h2>
          <p>
            Cancelling your subscription stops future charges but does not entitle you to a refund for the current
            billing period. Your subscription remains active until the end of the period you have already paid for,
            and your daily tickets continue to be issued until that date. After the period ends, your account
            reverts to the free tier and no further charges are made.
          </p>
          <p className="mt-2">
            To cancel your subscription, go to your <strong>Dashboard → Manage Plan</strong>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">9. Consumer Rights</h2>
          <p>
            Nothing in this Refund Policy limits or excludes your rights under the Consumer Protection Act, 2019
            (India) or any other applicable consumer protection legislation. If you believe your consumer rights
            have been violated, you may also contact the National Consumer Helpline (1800-11-4000) or file a
            complaint at the consumer forum.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">10. Changes to This Policy</h2>
          <p>
            We reserve the right to modify this Refund Policy at any time. Changes will be communicated via email
            or a notice on the Platform at least 7 days before taking effect. Continued use of the Platform
            constitutes your acceptance of the updated policy.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">Contact</h2>
          <div className="bg-muted/50 rounded-lg p-4 text-sm">
            <p><strong>One Pool Support</strong></p>
            <p>Email: <a href="mailto:support@onepool.in" className="text-primary hover:underline">support@onepool.in</a></p>
            <p>Response time: within 2 business days</p>
          </div>
        </section>

      </div>
    </div>
  );
}
