import { Component } from '@angular/core';
import { AiChatComponent } from './components/ai-chat/ai-chat.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [AiChatComponent],
  template: '<app-ai-chat />'
})
export class AppComponent {}
