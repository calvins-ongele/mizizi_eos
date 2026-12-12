type DevicePlatform = 'desktop' | 'mobile' | 'tablet' | 'unknown';
type UserAgentParsedData = {browser:string;os:string;deviceType:DevicePlatform;deviceName:string}