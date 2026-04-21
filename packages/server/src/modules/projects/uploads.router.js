const express = require('express');
const multer = require('multer');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');

const router = express.Router({ mergeParams: true });

// Setup S3 Client
const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB — to support video evidence
});

// POST /upload — Upload a file, return a 7-day pre-signed URL
router.post('/', authenticate, requireProjectAccess('viewer'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const bucketName = process.env.AWS_S3_BUCKET_NAME;
    if (!bucketName) {
      return res.status(500).json({ error: 'AWS_S3_BUCKET_NAME is not configured in .env' });
    }

    const ext = path.extname(req.file.originalname);
    const key = `projects/${req.params.projectId}/evidences/${uuidv4()}${ext}`;

    // Upload the file
    const putCommand = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
      // Store original filename as metadata for later reference
      Metadata: { 'original-name': Buffer.from(req.file.originalname).toString('base64') },
    });
    await s3.send(putCommand);

    // Generate a pre-signed GET URL (valid 7 days = 604800 seconds, max for IAM user)
    const getCommand = new GetObjectCommand({
      Bucket: bucketName,
      Key: key,
    });
    const signedUrl = await getSignedUrl(s3, getCommand, { expiresIn: 604800 });

    res.json({
      url: signedUrl,
      key,  // store the key so we can re-generate signed URLs later if needed
      name: req.file.originalname,
      type: req.file.mimetype.startsWith('image/') ? 'image'
          : req.file.mimetype.startsWith('video/') ? 'video'
          : 'file'
    });
  } catch (err) {
    next(err);
  }
});

// GET /signed-url?key=... — Re-generate a fresh signed URL for an existing S3 key
router.get('/signed-url', authenticate, requireProjectAccess('viewer'), async (req, res, next) => {
  try {
    const { key } = req.query;
    if (!key) return res.status(400).json({ error: 'key is required' });

    const bucketName = process.env.AWS_S3_BUCKET_NAME;
    const getCommand = new GetObjectCommand({ Bucket: bucketName, Key: key });
    const signedUrl = await getSignedUrl(s3, getCommand, { expiresIn: 604800 });

    res.json({ url: signedUrl });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
