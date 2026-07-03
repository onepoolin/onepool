export default function Privacy() {
  const updated = "14 June 2026";
  return (
    <div className="container mx-auto px-4 py-16 max-w-3xl">
      <h1 className="text-4xl font-black mb-2">Privacy Policy</h1>
      <p className="text-muted-foreground mb-10">Last updated: {updated}</p>

      <div className="prose prose-sm dark:prose-invert max-w-none space-y-8 text-sm leading-relaxed">

        <section>
          <h2 className="text-xl font-bold mb-3">1. Introduction</h2>
          <p>
            One Pool ("we", "us", or "our") operates the One Pool platform accessible at onepool.in (the "Platform").
            This Privacy Policy explains how we collect, use, disclose, and safeguard your personal information when you
            use our Platform in India. Please read this policy carefully. By accessing or using the Platform, you
            acknowledge that you have read and understood this Privacy Policy.
          </p>
          <p className="mt-2">
            This policy is published in accordance with Rule 3(1) of the Information Technology (Intermediaries
            Guidelines) Rules, 2011 and the Information Technology (Reasonable Security Practices and Procedures and
            Sensitive Personal Data or Information) Rules, 2011 (collectively, the "IT Rules") under the
            Information Technology Act, 2000 ("IT Act").
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">2. Information We Collect</h2>
          <h3 className="font-semibold mb-1">2.1 Information You Provide</h3>
          <ul className="list-disc pl-5 space-y-1 mb-3">
            <li>Account registration details: name, email address, and password (managed securely via Clerk).</li>
            <li>Payment information: when you subscribe to a plan, we collect billing details as required to process your payment. Full card numbers are not stored on our servers.</li>
            <li>Communications: any messages or feedback you send us at support@onepool.in.</li>
            <li>Bank account or UPI details provided for prize payout purposes.</li>
          </ul>
          <h3 className="font-semibold mb-1">2.2 Information Collected Automatically</h3>
          <ul className="list-disc pl-5 space-y-1 mb-3">
            <li>Log data: IP address, browser type, operating system, referring URLs, pages visited, and timestamps.</li>
            <li>Device identifiers and usage data generated when you interact with the Platform.</li>
            <li>Cookies and similar tracking technologies (see Section 7).</li>
          </ul>
          <h3 className="font-semibold mb-1">2.3 Information from Third Parties</h3>
          <p>
            If you sign in using Google via Clerk, we receive your name and email address from Google's OAuth service.
            We do not receive your Google password.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">3. How We Use Your Information</h2>
          <p>We use the information we collect to:</p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>Create and manage your account and subscription.</li>
            <li>Issue daily draw tickets based on your subscription tier.</li>
            <li>Conduct daily prize draws and communicate results to you.</li>
            <li>Process and transfer prize winnings to you.</li>
            <li>Respond to your customer support requests.</li>
            <li>Send you transactional emails (draw results, win notifications, subscription confirmations).</li>
            <li>Detect and prevent fraud, abuse, or other illegal activities.</li>
            <li>Comply with applicable laws and regulations, including tax reporting obligations under Indian law.</li>
            <li>Improve and personalise your experience on the Platform.</li>
            <li>Maintain security and integrity of the Platform.</li>
          </ul>
          <p className="mt-2">
            We do not sell your personal data to third parties.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">4. Legal Basis for Processing</h2>
          <p>We process your personal data on the following legal bases:</p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li><strong>Contract performance:</strong> to provide you with the services you have subscribed to.</li>
            <li><strong>Legal obligation:</strong> to comply with applicable Indian laws (IT Act, Income Tax Act, etc.).</li>
            <li><strong>Legitimate interests:</strong> to improve the Platform, prevent fraud, and ensure security.</li>
            <li><strong>Consent:</strong> for any optional marketing communications (you may withdraw consent at any time).</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">5. Sharing Your Information</h2>
          <p>We may share your information with:</p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li><strong>Clerk Inc.:</strong> our identity and authentication provider. Your email and password hash are managed by Clerk under their own privacy policy.</li>
            <li><strong>Cloud infrastructure providers:</strong> for hosting, storage, and database services (servers located within or outside India).</li>
            <li><strong>Payment processors:</strong> to process subscription payments. We share only the information necessary to complete transactions.</li>
            <li><strong>Legal and regulatory authorities:</strong> when required by applicable law, court order, or government request.</li>
            <li><strong>Business transfers:</strong> in the event of a merger, acquisition, or sale of assets, your information may be transferred to the acquiring entity.</li>
          </ul>
          <p className="mt-2">All third-party processors are required to handle your data in accordance with applicable privacy laws.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">6. Data Retention</h2>
          <p>
            We retain your personal data for as long as your account is active, or as needed to provide you services.
            After account deletion, we may retain anonymised records for up to 7 years to comply with Indian financial
            and tax regulations. Prize transaction records are retained for a minimum of 7 years as required by Indian
            law.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">7. Cookies</h2>
          <p>
            We use essential session cookies to keep you signed in to the Platform. We do not currently use third-party
            advertising cookies. You can disable cookies in your browser settings, but this may affect Platform
            functionality including the ability to sign in.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">8. Data Security</h2>
          <p>
            We implement industry-standard security measures including TLS/HTTPS encryption for all data in transit,
            secure password hashing, and restricted access to production systems. However, no method of transmission
            over the internet is 100% secure. In the event of a data breach that is likely to result in a risk to your
            rights, we will notify you as required by applicable law.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">9. Your Rights</h2>
          <p>Under applicable Indian law and this policy, you have the right to:</p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li><strong>Access:</strong> request a copy of the personal data we hold about you.</li>
            <li><strong>Correction:</strong> request that we correct inaccurate or incomplete data.</li>
            <li><strong>Deletion:</strong> request deletion of your account and personal data, subject to legal retention requirements.</li>
            <li><strong>Portability:</strong> request your personal data in a structured, machine-readable format.</li>
            <li><strong>Opt-out:</strong> unsubscribe from any marketing communications at any time.</li>
          </ul>
          <p className="mt-2">
            To exercise any of these rights, email us at{" "}
            <a href="mailto:support@onepool.in" className="text-primary hover:underline">support@onepool.in</a>.
            We will respond within 30 days.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">10. Children's Privacy</h2>
          <p>
            The Platform is not intended for individuals under the age of 18. We do not knowingly collect personal
            information from minors. If we become aware that a minor has provided us with personal data, we will
            delete it promptly. If you believe a minor has used the Platform, please contact us at
            support@onepool.in.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">11. Changes to This Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. When we make material changes, we will notify you
            by email or by posting a prominent notice on the Platform at least 7 days before the changes take effect.
            Your continued use of the Platform after the effective date constitutes acceptance of the updated policy.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">12. Governing Law</h2>
          <p>
            This Privacy Policy is governed by and construed in accordance with the laws of India, including the
            Information Technology Act, 2000 and the rules made thereunder. Any disputes shall be subject to the
            exclusive jurisdiction of the courts in India.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">13. Contact Us</h2>
          <p>If you have any questions about this Privacy Policy, please contact our Grievance Officer:</p>
          <div className="mt-3 bg-muted/50 rounded-lg p-4 text-sm">
            <p><strong>One Pool Support</strong></p>
            <p>Email: <a href="mailto:support@onepool.in" className="text-primary hover:underline">support@onepool.in</a></p>
            <p>Response time: within 30 days of receipt</p>
          </div>
        </section>

      </div>
    </div>
  );
}
