const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
require('dotenv').config({ path: '../../.env' });

async function test() {
  try {
    console.log("Bucket:", process.env.AWS_S3_BUCKET_NAME);
    const s3 = new S3Client({
      region: process.env.AWS_REGION || 'ap-southeast-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    const command = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: 'test.txt',
      Body: 'hello world',
      ACL: 'public-read',
    });

    await s3.send(command);
    console.log("Upload Success!");
  } catch (err) {
    console.error("Upload Error:", err.message);
    if (err.name === 'AccessDenied') {
       console.error("HINT: You might have 'Block Public Access' enabled on your bucket, or your IAM user lacks permissions.");
    }
  }
}
test();
