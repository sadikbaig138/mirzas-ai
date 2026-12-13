import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';

export type NotificationType = 'success' | 'error' | 'info';

@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notification.component.html',
  styleUrl: './notification.component.css'
})
export class NotificationComponent implements OnChanges {

  @Input() type: NotificationType = 'success';

  @Input() message = '';

  @Input() title = '';

  @Input() visible = false;

  @Input() duration = 3500;

  @Output() closed = new EventEmitter<void>();

  private timeoutId?: ReturnType<typeof setTimeout>;

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['visible'] || changes['duration']) {

      clearTimeout(this.timeoutId);

      if (this.visible && this.duration > 0) {
        this.timeoutId = setTimeout(() => {
          this.close();
        }, this.duration);
      }
    }
  }

  get icon(): string {

    switch (this.type) {
      case 'success':
        return '✓';

      case 'error':
        return '!';

      default:
        return 'i';
    }
  }

  close(): void {
    clearTimeout(this.timeoutId);
    this.closed.emit();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timeoutId);
  }
}