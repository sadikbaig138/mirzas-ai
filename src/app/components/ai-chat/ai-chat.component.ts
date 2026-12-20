import { Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiChatService } from '../../services/ai-chat.service';
import { ChatHistory, ChatMessage } from '../../models/chat.model';
import { AuthModalComponent } from '../auth-modal/auth-modal.component';
import { marked } from 'marked';
import { MirzasLogoComponent } from '../mirzas-logo/mirzas-logo.component';
import { any } from 'three/tsl';
import { MirzasAiLoaderComponent } from '../mirzas-loader/mirzas-ai-loader.component';
import { NotificationComponent, NotificationType } from './notification/notification.component';
import { AiBackgroundComponent } from '../background-ai/ai-background.component';
import { ThorBackgroundComponent } from '../background-ai/thor-background.component';
import { SpidermanBackgroundComponent } from '../background-ai/spiderman-background.component';

@Component({
  selector: 'app-ai-chat',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AuthModalComponent,
    ThorBackgroundComponent,
    SpidermanBackgroundComponent,
    AiBackgroundComponent,
    MirzasAiLoaderComponent,
    NotificationComponent
    
  ],
  templateUrl: './ai-chat.component.html',
  styleUrl: './ai-chat.component.css'
})
export class AiChatComponent {
  @ViewChild('messageContainer') messageContainer?: ElementRef<HTMLDivElement>;

  prompt = '';
  iconLogo="<Mirza's-Ai>";
  loading = false;
  searchText = '';
  activeChatId: number | null = null;
  messages: any[] = [];
  chatHistory: ChatHistory[] = [];
  userObj: any;
  isInitializing = true;
  isSidebarCollapsed = window.innerWidth <= 820;
  selectedTheme: any='neural';
  isVideoPaused = false;
  bgVideoRef: any;

  ngOnInit(): void {
    // Simulate initialization delay
    setTimeout(() => {
      this.isInitializing = false;
    }, 3000); // Adjust the delay as needed
  }

  constructor(private readonly aiService: AiChatService) {
    const userData = sessionStorage.getItem('user_data');
    if (userData) {
      console.log(userData);
      this.userObj = JSON.parse(userData);
    }
  }

  notificationVisible = false;
notificationType: NotificationType = 'success';
notificationTitle = '';
notificationMessage = '';

showNotification(
    type: NotificationType,
    title: string,
    message: string
  ): void {

  this.notificationType = type;
  this.notificationTitle = title;
  this.notificationMessage = message;
  this.notificationVisible = false;

  setTimeout(() => {
      this.notificationVisible = true;
    });
  }

  closeNotification(): void {
    this.notificationVisible = false;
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
  this.showNotification(
      'success',
      'Login successful!',
      'Welcome back to Mirza’s-Ai.');

  this.userObj={
    name:response.name,
    userId:response.userId,
    email:response.email
  };
  sessionStorage.setItem('user_data', JSON.stringify(this.userObj));

  this.aiService.getLastChatByUserId(this.userObj.userId).subscribe({
    next: (response: ChatHistory[]) => {
        response.forEach((chat: ChatHistory) => {
          const chatL: ChatHistory = {
            id: chat.id,
            title: chat.title.length > 35 ? `${chat.title.slice(0, 35)}…` : chat.title,
            messages: [],
            updatedAt: new Date()
        };
        this.chatHistory.push(chatL);
      });
    }
  });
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

  sendMessage():Promise<void>{
      if(this.userObj!=null)
        return this.sendMessageWithPost();
      else
        return this.sendMessageWithTrial();
  }

  /** 
  async sendMessageByUI(): Promise<void> {
    const question = this.prompt.trim();
    if (!question || this.loading) return;

  
    this.messages.push({
      id: Date.now(),
      role: 'user',
      content: question,
      timestamp: new Date()
    });

    this.prompt = '';
    this.loading = true;

    const messageObj = {
      content: question,
      userId: this.userObj?.userId
    }

    let responseContent="";
    await this.aiService.sendMessagePost(
      messageObj,
      (chunk: string) => {
        // Append each incoming chunk
        responseContent = responseContent +chunk;

        // Refresh Angular UI
        //this.messages = [...this.messages];
      }
    );
        console.log('Received chunk:', responseContent);

    // Convert Markdown once the stream is complete
    this.messages.push({
          id: Date.now() + 1,
          role: 'assistant',
          content: this.convertMarkdown(responseContent) ?? 'The AI returned an empty response.',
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
    });
    this.scrollToBottom();
  }*/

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

logout(): void {
  this.showProfileMenu = false;
  this.showProfilePanel = false;
  // Clear your authentication token
  sessionStorage.removeItem('access_token');
  sessionStorage.removeItem('user_data');
  this.userObj=null;
  this.chatHistory=[];
  this.showNotification(
      'success',
      'Logut successful!',
      'Fir milenge dubara!!.');
  // Navigate to login or update your authentication state
}

sendMessageWithTrial(): any {
    const question = this.prompt.trim();
    if (!question || this.loading) return;

    this.messages.push({
      id: Date.now(),
      role: 'user',
      content: question,
      timestamp: new Date()
    });
    this.prompt = '';
    this.loading = true;

    this.aiService.sendMessageWithTrial(question).subscribe({
      next: response => {
        console.log('Received response:', response);
        this.messages.push({
          id: Date.now() + 1,
          role: 'assistant',
          content: this.convertMarkdown(response ?? 'The AI returned an empty response.'),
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
          timestamp: new Date(),
          error: true
        });
        this.loading = false;
        this.saveChat();
        this.scrollToBottom();
      }
    });
    this.scrollToBottom();
  }


  sendMessageWithPost(): any {
    const question = this.prompt.trim();
    if (!question || this.loading) return;

    this.messages.push({
      id: Date.now(),
      role: 'user',
      content: question,
      timestamp: new Date()
    });
    this.prompt = '';
    this.loading = true;

    const messageObj = {
      content: question,
      userId: this.userObj?.userId
    }
    this.aiService.sendMessageWithPost(messageObj).subscribe({
      next: response => {
        console.log('Received response:', response);
        this.messages.push({
          id: Date.now() + 1,
          role: 'assistant',
          content: this.convertMarkdown(response ?? 'The AI returned an empty response.'),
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
          timestamp: new Date(),
          error: true
        });
        this.loading = false;
        this.saveChat();
        this.scrollToBottom();
      }
    });
    this.scrollToBottom();
  }

private convertMarkdown(content: any): string {
  return marked.parse(content, {
    gfm: true,
    breaks: true,
    async: false
  }) as string;
}

onPromptKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!this.loading && this.prompt?.trim()) {
        this.sendMessage();
      }
    }
  }

  toggleVideoPlayback(): void {
    const video = this.bgVideoRef?.nativeElement;
    if (!video) return;

    if (video.paused) {
      this.isVideoPaused = false;
      video.muted = true;
      video.play().catch(() => {});
    } else {
      this.isVideoPaused = true;
      video.pause();
    }
  }

  playBackgroundVideo(): void {
    const video = this.bgVideoRef?.nativeElement;
    if (!video || this.isVideoPaused) return;
    video.muted = true;
    video.play().catch(() => {
      // Autoplay blocked until next user interaction
    });
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  onThemeChange(theme:any): void {
    this.selectedTheme = theme;
    //this.changeTheme(theme);

    queueMicrotask(() => {
      const video = this.bgVideoRef?.nativeElement;
      if (!video) return;
      video.load();
      this.playBackgroundVideo();
    });
  }

  get backgroundVideoSrc(): string {
    switch (this.selectedTheme) {
      case 'ironman':
        return '/assets/ironman.mp4';
      case 'vision':
        return 'assets/vision.mp4';
      default:
        return '/assets/Neural.mp4';
    }
  }

showProfilePanel = false;

toggleProfileMenu(): void {
  this.showProfileMenu = !this.showProfileMenu;
}

openProfile(): void {
  this.showProfileMenu = false;
  this.showProfilePanel = true;
}

closeProfile(): void {
  this.showProfilePanel = false;
}

}
