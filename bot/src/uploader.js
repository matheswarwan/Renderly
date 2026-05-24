'use strict'

require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3')
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner')
const fs = require('fs')
const path = require('path')

function log(msg) {
  console.log(`[${new Date().toISOString()}] [uploader] ${msg}`)
}
function logErr(msg, err) {
  console.error(`[${new Date().toISOString()}] [uploader] ${msg}`, err?.message || err || '')
}

let s3 = null

function getS3() {
  if (!s3) {
    s3 = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    })
  }
  return s3
}

/**
 * Uploads a local screenshot file to S3 and returns the public URL.
 *
 * @param {string} localPath   - Absolute path to the screenshot file
 * @param {string} testId      - The test ID
 * @param {string} clientName  - Email client name (e.g. 'Gmail')
 * @returns {Promise<string>}  Public S3 URL
 */
async function uploadScreenshot(localPath, testId, clientName) {
  const bucket = process.env.S3_BUCKET_NAME
  const region = process.env.AWS_REGION || 'us-east-1'

  if (!bucket) {
    throw new Error('S3_BUCKET_NAME is not set')
  }

  const timestamp = Date.now()
  const safeClientName = clientName.toLowerCase().replace(/\s+/g, '-')
  const key = `screenshots/${testId}/${safeClientName}-${timestamp}.png`

  log(`Uploading ${path.basename(localPath)} → s3://${bucket}/${key}`)

  const fileBuffer = fs.readFileSync(localPath)

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fileBuffer,
    ContentType: 'image/png',
  })

  await getS3().send(command)

  // Clean up local temp file
  try {
    fs.unlinkSync(localPath)
    log(`Deleted local temp file: ${localPath}`)
  } catch (err) {
    logErr(`Could not delete temp file ${localPath}:`, err)
  }

  // Generate a pre-signed URL valid for 7 days
  const getCommand = new GetObjectCommand({ Bucket: bucket, Key: key })
  const url = await getSignedUrl(getS3(), getCommand, { expiresIn: 60 * 60 * 24 * 7 })
  log(`Upload complete: ${url}`)
  return url
}

module.exports = { uploadScreenshot }
