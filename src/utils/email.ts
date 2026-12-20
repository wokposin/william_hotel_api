import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import fs from "fs";
import path from "path";


dotenv.config()

/**
 * Generate a PDF buffer from given HTML content using Puppeteer.
 * @param {string} htmlContent - The HTML content to convert to PDF
 * @returns {Promise<Buffer>} - The generated PDF as a Buffer
 */
// export async function generatePayslipPDF(htmlContent: string): Promise<Buffer> {
//   let browser: any = null;

//   try {
//     console.log("[PDF] Launching headless browser...");
//     browser = await puppeteer.launch({
//       headless: true,
//       args: ["--no-sandbox", "--disable-setuid-sandbox"],
//     });

//     const page = await browser.newPage();

//     console.log("[PDF] Setting HTML content...");
//     await page.setContent(htmlContent, {
//       waitUntil: "networkidle0", // ensures all fonts/images/styles are loaded
//       timeout: 0,
//     });

//     console.log("[PDF] Emulating screen for proper rendering...");
//     await page.emulateMediaType("screen"); // ensures correct colors & fonts

//     console.log("[PDF] Generating PDF...");
//     const pdfBuffer = await page.pdf({
//       format: "A4",
//       printBackground: true,
//       margin: {
//         top: "20mm",
//         bottom: "20mm",
//         left: "15mm",
//         right: "15mm",
//       },
//       scale: 1.2, // sharper text/images
//     });

//     console.log("[PDF] PDF generation completed.");
//     return pdfBuffer;
//   } catch (error) {
//     console.error("[PDF] Error generating PDF:", error);
//     throw error;
//   } finally {
//     if (browser) {
//       console.log("[PDF] Closing browser...");
//       await browser.close();
//     }
//   }
// }

/**
 * Read an HTML email template from file and replace placeholders.
 * 
 * @param filePath - Path to the HTML template
 * @param placeholders - key/value map of placeholders and their replacement values
 * @returns string - processed HTML email content
 */
export function readHtmlTemplate(
  fileName: string,
  placeholders?: { [key: string]: string | number; }
): string {
  try {
    // Resolve absolute path from project root (src/emailTemplates)
    const absolutePath = path.resolve(__dirname, "../emailTemplates", fileName);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Template file does not exist: ${absolutePath}`);
    }

    // Read the template
    let content = fs.readFileSync(absolutePath, "utf-8");

    // Replace placeholders
    if (placeholders) {
      for (const [key, value] of Object.entries(placeholders)) {
        const regex = new RegExp(`\\$\\{${key}\\}`, "g"); // matches ${key}
        content = content.replace(regex, String(value));
      }
    }

    return content;
  } catch (err) {
    console.error("Error reading template:", err);
    return "";
  }
}


/**
 * Send an email via Zoho Mail SMTP
 * @param {string} senderEmail - Zoho Mail email address
 * @param {string} appPassword - Zoho Mail app-specific password
 * @param {string} recipient - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} body - Email content
 * @param {'html'|'text'} mailType - Email type ('html' or 'text')
 * @returns {Promise<boolean>}
 */export const zohoSendEmail = async (
  senderEmail: string,
  appPassword: string,
  recipient: string,
  subject: string,
  body: string,
  mailType: 'html' | 'text' = 'html',
  attachments?: { filename: string; path?: string; content?: any; contentType?: string }[]
): Promise<boolean> => {
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.zoho.com',
      port: 465,
      secure: true,
      auth: {
        user: senderEmail,
        pass: appPassword,
      },
    });

    const mailOptions = {
      from: senderEmail,
      to: recipient,
      subject,
      [mailType]: body,
      attachments: attachments || []
    };

    await transporter.sendMail(mailOptions);
    return true;
  } catch (error: any) {
    console.error("Zoho Mail Send Error:", error);
    return false;
  }
};