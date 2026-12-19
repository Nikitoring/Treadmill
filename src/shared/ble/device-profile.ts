export const applegateHomeRunProfile = {
  id: 'applegate-homerun',
  label: 'APPLEGATE HOMERUN',
  bleName: 'RZ_TreadMill',
  manufacturer: 'FITSHOW',
  module: 'FS-BT-D2',
  hardware: '1.0',
  firmware: '1.1.6',
  services: ['180a', '1826', 'fff0'],
  characteristics: ['2acc', '2acd', '2ad3', '2ad4', '2ad5', '2ad9', '2ada', 'fff1', 'fff2']
} as const

export function isProfileNameMatch(name: string): boolean {
  return name.trim().toLowerCase() === applegateHomeRunProfile.bleName.toLowerCase()
}

export function shortUuid(uuid: string): string {
  const compact = uuid.toLowerCase().replaceAll('-', '')
  return compact.endsWith('00001000800000805f9b34fb') ? compact.slice(0, 8).replace(/^0000/, '') : uuid
}

export function knownServiceName(uuid: string): string | undefined {
  const value = shortUuid(uuid)
  return ({ '180a': 'Device Information', '1826': 'Fitness Machine Service', fff0: 'FITSHOW vendor service' } as Record<string, string>)[value]
}

export function knownCharacteristicName(uuid: string): string | undefined {
  const value = shortUuid(uuid)
  return ({ '2acc': 'Fitness Machine Feature', '2acd': 'Treadmill Data', '2ad3': 'Training Status', '2ad4': 'Supported Speed Range', '2ad5': 'Supported Inclination Range', '2ad9': 'Fitness Machine Control Point', '2ada': 'Fitness Machine Status', fff1: 'FITSHOW data (raw)', fff2: 'FITSHOW data (writes disabled)' } as Record<string, string>)[value]
}
