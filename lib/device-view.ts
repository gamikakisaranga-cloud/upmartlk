const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type DeviceViewResponse = {
  deviceId?: unknown;
  error?: unknown;
  viewsCount?: unknown;
};

export async function recordDeviceView(endpoint: string) {
  let deviceId = '';
  try {
    deviceId = window.localStorage.getItem('upmart-device-id') ?? '';
    if (!DEVICE_ID_PATTERN.test(deviceId)) {
      deviceId = window.crypto.randomUUID();
      window.localStorage.setItem('upmart-device-id', deviceId);
    }
  } catch {
    deviceId = '';
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: deviceId ? { 'x-upmart-device-id': deviceId } : undefined,
  });
  const result = await response.json() as DeviceViewResponse;
  if (!response.ok) {
    throw new Error(typeof result.error === 'string' ? result.error : 'Could not record page view.');
  }
  if (typeof result.viewsCount !== 'number') throw new Error('The page view response was invalid.');

  if (typeof result.deviceId === 'string') {
    try {
      window.localStorage.setItem('upmart-device-id', result.deviceId);
    } catch {
      // The server cookie remains available if local storage is disabled.
    }
  }
  return result.viewsCount;
}
