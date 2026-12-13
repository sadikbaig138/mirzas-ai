
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-ai-loader',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mirzas-ai-loader.component.html',
  styleUrl: './mirzas-ai-loader.component.css'
})
export class MirzasAiLoaderComponent {

  @Input() message: string = 'AI IS THINKING';

  @Input() showBrand: boolean = true;

  @Input() compact: boolean = false;

}
