import nodemailer from "nodemailer";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
      return Response.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const subscriberEmail = email.trim();

    // Same transport as the contact form: Namecheap Private Email SMTP, port 465
    const transporter = nodemailer.createTransport({
      host: "mail.privateemail.com",
      port: 465,
      secure: true, // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER, // e.g., info@scippra.com
        pass: process.env.EMAIL_PASS, // Your Namecheap email password
      },
    });

    // Send the subscriber's address to Wisdom's Gmail inbox
    await transporter.sendMail({
      from: `"Scippra Website" <${process.env.EMAIL_USER}>`,
      to: "scippra@gmail.com",
      replyTo: subscriberEmail,
      subject: "New Newsletter Subscriber",
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2 style="color: #1e1b4b;">New Newsletter Subscriber</h2>
          <p>Someone subscribed to the Scippra newsletter on the website.</p>
          <p><b>Email:</b> ${subscriberEmail}</p>
        </div>
      `,
    });

    return Response.json(
      { success: true, message: "Thanks, you are subscribed" },
      { status: 200 }
    );
  } catch (error) {
    // CRITICAL: Log the actual error to the Vercel console for debugging
    console.error("Newsletter Nodemailer Error:", error);

    return Response.json(
      { success: false, message: "Failed to subscribe. Please try again." },
      { status: 500 }
    );
  }
}
