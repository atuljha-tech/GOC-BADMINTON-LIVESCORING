import { Player } from './player';

export type TeamLogoPreset =
  | 'shuttle'
  | 'lightning'
  | 'crown'
  | 'flame'
  | 'shield'
  | 'star'
  | 'rocket'
  | 'eagle';

export interface Team {
  id: string;
  name: string;
  color: string;
  logoPreset?: TeamLogoPreset;
  logoDataUrl?: string; // Optional uploaded logo data URL
  players: Player[];
}
