import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ChatHistory } from '../models/chat.model';

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  answer: string;
}

export interface ChatRequest {
  chat: string;
  userId: string;
  conversationId: string;
}

@Injectable({ providedIn: 'root' })
export class AiChatService {
  private readonly apiUrl = 'https://mirzas-ai-rag-chat-model.onrender.com/';

  constructor(private readonly http: HttpClient) {}

  sendMessageWithTrial(message: string) {
  return this.http.get(
    this.apiUrl+'chatApi/chatWithMirzaTrial',
    {
      params: {
        chat: message
      },
      responseType: 'text'
    }
  );
}

sendMessageWithPost(message: any): Observable<string> {
  return this.http.post(
    this.apiUrl+'chatApi/promptWithChat',
    message,
    {
      responseType: 'text'
    }
  );
}

getLastChatByUserId(userId: string):Observable<ChatHistory[]> {
  return this.http.get<ChatHistory[]>(
    this.apiUrl+'chatApi/getAllChatByUserId',
    {
      params: {
        userId: userId
      },
      responseType: 'json'}
  );
}
  
}
