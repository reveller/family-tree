/**
 * AWS S3 service for document storage
 * Handles upload, retrieval, and deletion of documents
 */

const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');

// Configure AWS
AWS.config.update({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

const s3 = new AWS.S3();

class S3Service {
    /**
     * Upload document to S3
     * @param {Buffer} file - File buffer
     * @param {string} fileName - Original filename
     * @param {string} mimeType - File MIME type
     * @returns {Object} Upload result with URL
     */
    async uploadDocument(file, fileName, mimeType) {
        const key = `documents/${uuidv4()}-${fileName}`;
        
        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
            Body: file,
            ContentType: mimeType,
            ServerSideEncryption: 'AES256'
        };

        try {
            const result = await s3.upload(params).promise();
            return {
                key,
                url: result.Location,
                bucket: result.Bucket
            };
        } catch (error) {
            throw new Error(`S3 upload failed: ${error.message}`);
        }
    }

    /**
     * Get signed URL for document access
     * @param {string} key - Document key in S3
     * @returns {string} Signed URL valid for 1 hour
     */
    async getSignedUrl(key) {
        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
            Expires: 3600 // 1 hour
        };

        try {
            return await s3.getSignedUrlPromise('getObject', params);
        } catch (error) {
            throw new Error(`Failed to generate signed URL: ${error.message}`);
        }
    }

    /**
     * Delete document from S3
     * @param {string} key - Document key in S3
     */
    async deleteDocument(key) {
        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key
        };

        try {
            await s3.deleteObject(params).promise();
        } catch (error) {
            throw new Error(`S3 deletion failed: ${error.message}`);
        }
    }
}

module.exports = new S3Service();
