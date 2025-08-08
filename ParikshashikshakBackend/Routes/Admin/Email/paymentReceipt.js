const express = require("express");
const router = express.Router();
const nodemailer = require("nodemailer");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

router.post("/send-receipt", async (req, res) => {
  const { username, email, amount, transactionId } = req.body;

  if (!email || !username || !amount || !transactionId) {
    return res.status(400).json({ success: false, error: "Missing fields" });
  }

  try {
    // Define the folder and ensure it exists
    const receiptDir = path.join(__dirname, "../../receipts");
    if (!fs.existsSync(receiptDir)) {
      fs.mkdirSync(receiptDir, { recursive: true });
    }

    // Define full PDF path
    const filePath = path.join(receiptDir, `receipt-${transactionId}.pdf`);

    // Generate PDF receipt
    const doc = new PDFDocument();
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(25).text("Payment Receipt", { align: "center" });
    doc.moveDown();
    doc.fontSize(16).text(`Name: ${username}`);
    doc.text(`Email: ${email}`);
    doc.text(`Amount: ₹${amount}`);
    doc.text(`Transaction ID: ${transactionId}`);
    doc.text(`Date: ${new Date().toLocaleString()}`);
    doc.end();

    stream.on("finish", async () => {
      try {
        // Setup Nodemailer
        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
          },
        });

        // Prepare email
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: email,
          subject: "Payment Receipt",
          html: `<p>Hi ${username},</p><p>Thank you for your payment. Please find your receipt attached.</p>`,
          attachments: [
            {
              filename: `Receipt-${transactionId}.pdf`,
              path: filePath,
              contentType: "application/pdf",
            },
          ],
        };

        await transporter.sendMail(mailOptions);

        // Delete file after sending
        fs.unlinkSync(filePath);

        res.json({ success: true, message: "Receipt sent successfully." });
      } catch (emailErr) {
        console.error("Email sending error:", emailErr.message);
        res.status(500).json({ success: false, error: "Failed to send email." });
      }
    });
  } catch (err) {
    console.error("PDF generation error:", err.message);
    res.status(500).json({ success: false, error: "Failed to generate receipt." });
  }
});

module.exports = router;
