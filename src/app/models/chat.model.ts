export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface ChatHistory {
  id: number;
  title: string;
  messages: ChatMessage[];
  updatedAt: Date;
}
