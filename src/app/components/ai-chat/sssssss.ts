import { Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiChatService } from '../../services/ai-chat.service';
import { ChatHistory, ChatMessage } from '../../models/chat.model';
import { AuthModalComponent } from '../auth-modal/auth-modal.component';
import { AiBackgroundComponent } from '../background-ai/ai-background.component';
import { marked } from 'marked';
import { MirzasLogoComponent } from '../mirzas-logo/mirzas-logo.component';

@Component({
  selector: 'app-ai-chat',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AuthModalComponent,
    AiBackgroundComponent,
    MirzasLogoComponent
    
  ],
  templateUrl: './ai-chat.component.html',
  styleUrl: './ai-chat.component.css'
})
export class AiChatComponent {
  @ViewChild('messageContainer') messageContainer?: ElementRef<HTMLDivElement>;

  prompt = '';
  loading = false;
  searchText = '';
  activeChatId: number | null = null;
  messages: any[] = [];
  chatHistory: ChatHistory[] = [];
  userObj: any;


  constructor(private readonly aiService: AiChatService) {
    const userData = sessionStorage.getItem('user_data');
    if (userData) {
      console.log(userData);
      //this.userObj = JSON.parse(userData);
    }
  }

  get filteredHistory(): ChatHistory[] {
    const query = this.searchText.trim().toLowerCase();
    return this.chatHistory.filter(chat => chat.title.toLowerCase().includes(query));
  }

  showAuthModal = false;

authMode: 'login' | 'register' = 'login';

openAuthModal(mode: 'login' | 'register'): void {
  this.authMode = mode;
  this.showAuthModal = true;
}

closeAuthModal(): void {
  this.showAuthModal = false;
}

onAuthenticated(response: any): void {
  console.log('User authenticated successfully:', response);
  this.userObj={
    name:response.name,
    userId:response.userId,
    email:response.email
  };
  this.showAuthModal = false;

  // You can load the authenticated user's chat history here.
}

  newChat(): void {
    this.activeChatId = null;
    this.messages = [];
    this.prompt = '';
  }

  openChat(chat: ChatHistory): void {
    this.activeChatId = chat.id;
    this.messages = [...chat.messages];
  }

  useSuggestion(value: string): void {
    this.prompt = value;
  }

  async sendMessage(): Promise<void> {
    const question = this.prompt.trim();
    if (!question || this.loading) return;

    const assistantMessage = {
      id: Date.now(),
      role: 'user',
      content: question,
      timestamp: new Date()
    }

    this.messages.push(assistantMessage);
    this.prompt = '';
    this.loading = true;

    const messageObj = {
      content: question,
      userId: this.userObj?.userId
    }

    await this.aiService.sendMessagePost(
      messageObj,
      (chunk: string) => {
        // Append each incoming chunk
        assistantMessage.content += chunk;

        // Refresh Angular UI
        //this.messages = [...this.messages];
      }
    );
        console.log('Received chunk:', assistantMessage.content);

    // Convert Markdown once the stream is complete
    this.messages.push({
          id: Date.now() + 1,
          role: 'assistant',
          content: this.convertMarkdown(assistantMessage.content) ?? 'The AI returned an empty response.',
          timestamp: new Date()
        });
            
        this.saveChat();
        this.loading = false;
        this.scrollToBottom();
 

    //this.messages = [...this.messages];


    /**
    this.aiService.sendMessagePost(messageObj).subscribe({
      next: async response => {
        this.messages.push({
          id: Date.now() + 1,
          role: 'assistant',
          content: this.convertMarkdown(response) ?? 'The AI returned an empty response.',
          timestamp: new Date()
        });

        this.saveChat();
        this.loading = false;
        this.scrollToBottom();
      },
      error: () => {
        this.messages.push({
          id: Date.now() + 2,
          role: 'assistant',
          content: 'Unable to reach the AI service. Check that your Spring Boot backend is running and try again.',
          timestamp: new Date()
        });
        this.loading = false;
        this.saveChat();
        this.scrollToBottom();
      }
    });*/
    this.scrollToBottom();
  }

  deleteChat(id: number, event: MouseEvent): void {
    event.stopPropagation();
    this.chatHistory = this.chatHistory.filter(chat => chat.id !== id);
    if (this.activeChatId === id) this.newChat();
  }

  copyMessage(content: string): void {
    void navigator.clipboard?.writeText(content);
  }

  private saveChat(): void {
    if (!this.messages.length) return;

    const firstQuestion = this.messages.find(message => message.role === 'user')?.content ?? 'New Chat';
    const existing = this.chatHistory.find(chat => chat.id === this.activeChatId);

    if (existing) {
      existing.messages = [...this.messages];
      existing.updatedAt = new Date();
    } else {
      const chat: ChatHistory = {
        id: Date.now(),
        title: firstQuestion.length > 35 ? `${firstQuestion.slice(0, 35)}…` : firstQuestion,
        messages: [...this.messages],
        updatedAt: new Date()
      };
      this.chatHistory.unshift(chat);
      this.activeChatId = chat.id;
    }
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const element = this.messageContainer?.nativeElement;
      if (element) element.scrollTop = element.scrollHeight;
    });
  }

  user: any = null;
showProfileMenu = false;

toggleProfileMenu(): void {
  this.showProfileMenu = !this.showProfileMenu;
}

openProfile(): void {
  this.showProfileMenu = false;
  // Open your profile modal or profile page
}

logout(): void {
  this.showProfileMenu = false;

  // Clear your authentication token
  localStorage.removeItem('token');

  // Navigate to login or update your authentication state
}

private convertMarkdown(content: any): string {
  return marked.parse(content, {
    gfm: true,
    breaks: true,
    async: false
  }) as string;
}


//https://chatgpt.com/c/6b118e86-b3a0-83ee-8f15-6069a9065301
//nwoqidsopdezbdok
}
