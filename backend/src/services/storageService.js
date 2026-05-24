const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3')
const { getSignedUrl: awsGetSignedUrl } = require('@aws-sdk/s3-request-presigner')
const fs = require('fs')
const path = require('path')

let s3Client = null

function getS3Client() {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    })
  }
  return s3Client
}

const BUCKET = () => process.env.S3_BUCKET_NAME
const REGION = () => process.env.AWS_REGION || 'us-east-1'

/**
 * Uploads a local file to S3.
 *
 * @param {string} localPath  - Absolute path to the local file
 * @param {string} key        - S3 object key (path inside the bucket)
 * @returns {Promise<{url: string, key: string}>}
 */
async function uploadFile(localPath, key) {
  const fileBuffer = fs.readFileSync(localPath)
  const ext = path.extname(localPath).toLowerCase()
  const contentType = ext === '.png' ? 'image/png' : ext === '.jpg' ? 'image/jpeg' : 'application/octet-stream'

  const command = new PutObjectCommand({
    Bucket: BUCKET(),
    Key: key,
    Body: fileBuffer,
    ContentType: contentType,
  })

  await getS3Client().send(command)

  const url = `https://${BUCKET()}.s3.${REGION()}.amazonaws.com/${key}`
  return { url, key }
}

/**
 * Generates a presigned GET URL for a private S3 object.
 *
 * @param {string} key       - S3 object key
 * @param {number} expiresIn - Expiry in seconds (default 3600 = 1 hour)
 * @returns {Promise<string>} Presigned URL
 */
async function getSignedUrl(key, expiresIn = 3600) {
  const command = new GetObjectCommand({
    Bucket: BUCKET(),
    Key: key,
  })

  return awsGetSignedUrl(getS3Client(), command, { expiresIn })
}

/**
 * Deletes an object from S3.
 *
 * @param {string} key - S3 object key
 * @returns {Promise<void>}
 */
async function deleteFile(key) {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET(),
    Key: key,
  })
  await getS3Client().send(command)
}

module.exports = { uploadFile, getSignedUrl, deleteFile }
