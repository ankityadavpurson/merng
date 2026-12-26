const { RESEND_API_KEY, MAIL_FROM, APP_URL } = process.env;

const isProduction = process.env.NODE_ENV === "production";
const isConfigured = Boolean(RESEND_API_KEY && MAIL_FROM);
const appUrl = (APP_URL || (isProduction ? "" : "http://localhost:3000")).replace(
  /\/+$/,
  ""
);

if (isProduction && !(isConfigured && appUrl)) {
  console.warn(
    "Verification emails cannot be sent: set RESEND_API_KEY, MAIL_FROM and APP_URL. New users will not be able to log in."
  );
}

// Resolves to true if Resend accepted the email, false if it could not be sent
module.exports.sendVerificationEmail = async (email, token) => {
  const link = `${appUrl}/verify-email?token=${token}`;

  if (!isConfigured && !isProduction) {
    console.log(`Verification link for ${email}: ${link}`);
    return true;
  }

  try {
    if (!isConfigured || !appUrl) {
      throw new Error("RESEND_API_KEY, MAIL_FROM or APP_URL is not set");
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: MAIL_FROM,
        to: [email],
        subject: "Verify your email for Open Post",
        text: `Confirm your email address to finish registering for Open Post:\n\n${link}\n\nThis link expires in 24 hours. If you didn't register, ignore this email.`,
        html: `<p>Confirm your email address to finish registering for Open Post:</p><p><a href="${link}">Verify my email</a></p><p>This link expires in 24 hours. If you didn't register, ignore this email.</p>`,
      }),
      // Registration waits for the email, so fail fast if Resend is unreachable
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Resend ${response.status}: ${await response.text()}`);
    }
    return true;
  } catch (error) {
    console.error("Could not send verification email:", error.message);
    return false;
  }
};
