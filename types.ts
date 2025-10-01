export interface Transcript {
  id: string;
  text: string;
  source: 'user' | 'ai';
  isFinal: boolean;
}
