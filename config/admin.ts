import * as crypto from 'crypto'

export default ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET')
  },
  apiToken: {
    salt: env('API_TOKEN_SALT')
  },
  transfer: {
    token: {
      // Falls back to a random salt (transfer tokens then stop working after a restart).
      salt: env('TRANSFER_TOKEN_SALT', crypto.randomBytes(16).toString('base64'))
    }
  },
  secrets: {
    // Strapi 5: used to encrypt API tokens so they can be viewed again in the admin panel.
    encryptionKey: env('ENCRYPTION_KEY')
  },
  flags: {
    nps: env.bool('FLAG_NPS', false),
    promoteEE: env.bool('FLAG_PROMOTE_EE', false)
  }
})
