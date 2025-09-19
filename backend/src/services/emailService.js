/**
 * Email service using Nodemailer
 * Handles email notifications for requests and comments
 */

const nodemailer = require('nodemailer');

// Create transporter
const transporter = nodemailer.createTransporter({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD
    }
});

class EmailService {
    /**
     * Send email notification to admins about new request
     * @param {Object} request - Request details
     * @param {Object} user - User who submitted request
     */
    async notifyAdminsNewRequest(request, user) {
        const adminEmails = process.env.ADMIN_EMAILS.split(',');
        
        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: adminEmails,
            subject: 'New Family Tree Data Request',
            html: `
                <h2>New Request Submitted</h2>
                <p><strong>Submitted by:</strong> ${user.firstName} ${user.lastName} (${user.email})</p>
                <p><strong>Request Type:</strong> ${request.type}</p>
                <p><strong>Description:</strong></p>
                <p>${request.description}</p>
                <p><strong>Documents:</strong> ${request.documents?.length || 0} attached</p>
                <hr>
                <p><a href="${process.env.FRONTEND_URL}/admin/requests/${request.id}">Review Request</a></p>
            `
        };

        try {
            await transporter.sendMail(mailOptions);
        } catch (error) {
            console.error('Email sending failed:', error);
        }
    }

    /**
     * Notify about new comment on request
     * @param {Object} request - Request details
     * @param {Object} comment - Comment details
     * @param {Array} recipients - Email addresses to notify
     */
    async notifyComment(request, comment, recipients) {
        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: recipients,
            subject: `New Comment on Request #${request.id}`,
            html: `
                <h2>New Comment Added</h2>
                <p><strong>Comment by:</strong> ${comment.authorName}</p>
                <p><strong>Comment:</strong></p>
                <blockquote>${comment.text}</blockquote>
                <hr>
                <p><a href="${process.env.FRONTEND_URL}/requests/${request.id}">View Request</a></p>
            `
        };

        try {
            await transporter.sendMail(mailOptions);
        } catch (error) {
            console.error('Email sending failed:', error);
        }
    }

    /**
     * Notify user about request status change
     * @param {Object} request - Request details
     * @param {string} userEmail - User's email
     * @param {string} status - New status
     */
    async notifyStatusChange(request, userEmail, status) {
        const statusText = status === 'approved' ? 'Approved' : 'Rejected';
        const statusColor = status === 'approved' ? 'green' : 'red';

        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: userEmail,
            subject: `Your Family Tree Request Has Been ${statusText}`,
            html: `
                <h2 style="color: ${statusColor};">Request ${statusText}</h2>
                <p>Your family tree data request has been ${statusText.toLowerCase()}.</p>
                ${status === 'approved' ? 
                    '<p>The data has been added to the family tree.</p>' :
                    '<p>Please review the admin comments for more information.</p>'
                }
                <hr>
                <p><a href="${process.env.FRONTEND_URL}/requests/${request.id}">View Request Details</a></p>
            `
        };

        try {
            await transporter.sendMail(mailOptions);
        } catch (error) {
            console.error('Email sending failed:', error);
        }
    }
}

module.exports = new EmailService();
