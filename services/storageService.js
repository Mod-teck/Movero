'use strict';

const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const s3 = new S3Client({ region: process.env.AWS_REGION || 'eu-central-1' });

exports.uploadFile = async (buffer, filename, mimetype) => {
  const key = `uploads/${filename}`;
  await s3.send(new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key, 
    Body: buffer,
    ContentType: mimetype,
    ServerSideEncryption: 'AES256',
  }));
  return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;
};
