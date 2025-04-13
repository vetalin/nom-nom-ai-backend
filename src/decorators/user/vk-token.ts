import { createHmac } from 'crypto';

export const checkToken = (token: string) => {
  const decodedToken = JSON.parse(Buffer.from(token, 'base64').toString());

  const urlWithParams = Object.entries(decodedToken)
    .filter(([key]) => key.startsWith('vk_'))
    .sort(([key1], [key2]) => key1.localeCompare(key2))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  const encodedToken = createHmac('sha256', process.env.VK_APP_SECRET_KEY)
    .update(urlWithParams)
    .digest()
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=$/, '');

  return encodedToken === decodedToken.sign;
};
