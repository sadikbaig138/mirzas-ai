
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import {
  Component,
  EventEmitter,
  Output,
  Input,
  OnInit,
  OnDestroy
} from '@angular/core';

import { Subscription, timer } from 'rxjs';
import { NotificationComponent, NotificationType } from '../ai-chat/notification/notification.component';

type AuthMode = 'login' | 'register';

interface AuthResponse {
  success: boolean;
  message: string;
  token?: string;
  verificationToken?: string;
  verified?: boolean;
  data?: any;
}

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, FormsModule,NotificationComponent],
  templateUrl: './auth-modal.component.html',
  styleUrls: ['./auth-modal.component.css']
})
export class AuthModalComponent implements OnInit, OnDestroy {

  @Input() initialMode: AuthMode = 'login';

  @Output() close = new EventEmitter<void>();
  @Output() authenticated = new EventEmitter<AuthResponse>();

  mode: AuthMode = 'login';

  isLoading = false;
  showPassword = false;

  errorMessage = '';
  successMessage = '';

  otpSent = false;
  otp = '';
  remainingSeconds = 0;

  private timerSubscription?: Subscription;
  private verificationToken = '';

  private readonly apiUrl = 'https://mirzas-ai-rag-chat-model.onrender.com/auth';

  // Change this URL if your notification service uses another port.
  private readonly otpApiUrl = 'https://mirzas-ai-rag-chat-model.onrender.com/api/otp';

  loginData = {
    email: '',
    password: ''
  };

  registerData = {
    name: '',
    email: '',
    gender: '',
    password: '',
    confirmPassword: ''
  };

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.mode = this.initialMode;
  }

  ngOnDestroy(): void {
    this.stopTimer();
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

  get formattedTime(): string {
    const minutes = Math.floor(this.remainingSeconds / 60);
    const seconds = this.remainingSeconds % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  switchMode(mode: AuthMode): void {
    this.stopTimer();

    this.mode = mode;
    this.errorMessage = '';
    this.successMessage = '';
    this.showPassword = false;

    this.resetOtpState();
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  closeModal(): void {
    this.stopTimer();
    this.close.emit();
  }

  // ---------------- LOGIN ----------------

  login(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.loginData.email || !this.loginData.password) {
      this.errorMessage = 'Please enter email and password.';
      return;
    }

    this.isLoading = true;

    this.http.post<AuthResponse>(
      `${this.apiUrl}/login`,
      this.loginData
    ).subscribe({
      next: (response) => {
        this.isLoading = false;

        if (response.token) {
          sessionStorage.setItem('access_token', response.token);

          this.authenticated.emit(response);
          this.closeModal();
        } else {
          this.errorMessage = response.message || 'Login failed.';
        }
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage =
          error.error?.message || 'Invalid email or password.';
      }
    });
  }

  // ---------------- SEND OTP ----------------

  sendOtp(isResend = false):void{
    this.createAccount();
  }

  sendOtp1(isResend = false): void {

    this.errorMessage = '';
    this.successMessage = '';

    if (!this.registerData.name.trim() ||
        !this.registerData.email ||
        !this.registerData.gender ||
        !this.registerData.password ||
        !this.registerData.confirmPassword) {

      this.errorMessage = 'Please fill in all fields.';
      return;
    }

    if (this.registerData.password.length < 8) {
      this.errorMessage = 'Password must contain at least 8 characters.';
      return;
    }

    if (this.registerData.password !== this.registerData.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    if (this.isLoading) return;

    this.isLoading = true;


    this.http.post<AuthResponse>(
      `${this.apiUrl}/sendOtp`,
      {
        name: this.registerData.name.trim(),
        email: this.registerData.email,
        gender: this.registerData.gender,
        password: this.registerData.password,
      }
    ).subscribe({
      next: (response) => {
        this.isLoading = false;
        console.log('OTP send response:', response);
        //if (response) {
          //this.errorMessage = response.message || 'Unable to send OTP.';
          //return;
        //}

        if(response.success === false){
          this.isLoading = false;
         // this.errorMessage = response.message || 'Unable to send OTP.';
          this.showNotification('error',response.message,'Please try again.'); 
         return;
        }

        this.otpSent = true;
        this.otp = '';
        this.verificationToken = '';

        this.startTimer();

       // this.successMessage = isResend
         // ? 'A new OTP has been sent to your email.'
         // : 'OTP sent successfully. Please check your email.';
      },
      error: (error) => {
        this.isLoading = false;
        //this.errorMessage =
          //error.error?.message || 'Unable to send OTP. Please try again.';
          this.otpSent = true;
        this.otp = '';
        this.verificationToken = '';

        this.startTimer();

        this.successMessage = isResend
          ? 'A new OTP has been sent to your email.'
          : 'OTP sent successfully. Please check your email.';
      
      }
    });
  }

  // ---------------- OTP TIMER ----------------

  private startTimer(): void {

    this.stopTimer();

    this.remainingSeconds = 60;

    this.timerSubscription = timer(0, 1000).subscribe(() => {

      if (this.remainingSeconds > 0) {
        this.remainingSeconds--;
      } else {
        this.stopTimer();
      }

    });
  }

  private stopTimer(): void {
    this.timerSubscription?.unsubscribe();
    this.timerSubscription = undefined;
  }

  // ---------------- OTP INPUT ----------------

  onOtpChange(value: string): void {

    this.otp = value
      .replace(/\D/g, '')
      .slice(0, 6);

    this.errorMessage = '';
  }

  // ---------------- VERIFY OTP ----------------

  verifyOtp(): void {

    this.errorMessage = '';
    this.successMessage = '';

    if (this.remainingSeconds <= 0) {
      this.errorMessage = 'OTP expired. Please request a new OTP.';
      return;
    }

    if (!/^\d{6}$/.test(this.otp)) {
      this.errorMessage = 'Please enter a valid 6-digit OTP.';
      return;
    }

    if (this.isLoading) return;

    this.isLoading = true;

    this.http.post<AuthResponse>(
      `${this.apiUrl}/verifyOtp`,
      {
        email: this.registerData.email,
        passCode: this.otp
      }
    ).subscribe({
      next: (response) => {
        console.log('verify response:', response);

        if (response.success === false) {
          this.isLoading = false;
//          this.errorMessage = response.message || 'Invalid OTP.';
          this.showNotification('error',response.message,'Please try again.');
          return;
        }

        //this.verificationToken = response.verificationToken;
        if(response.success === true){
          this.isLoading = false;
          this.successMessage = 'Email verified successfully!';
          this.showNotification('success','User Creation successfully',response.message);
          this.mode='login'
          //this.createAccount();
        } 

        this.stopTimer();
        this.successMessage = 'Email verified successfully!';
        //this.createAccount();

      },
      error: (error) => {
        this.showNotification(
      'error',
      error.message,
      'Please try again.');
        this.isLoading = false;
        this.errorMessage =
          error.error?.message || 'OTP verification failed.';
      }
    });
  }

  // ---------------- CREATE ACCOUNT ----------------

  private createAccount(): void {
    this.isLoading=true;
    const payload = {
      name: this.registerData.name.trim(),
      email: this.registerData.email,
      gender: this.registerData.gender,
      password: this.registerData.password,
      verificationToken: this.verificationToken
    };

    this.http.post<AuthResponse>(
      `${this.apiUrl}/createUser`,
      payload
    ).subscribe({

      next: (response) => {

        this.isLoading = false;

        if (response.success === false) {
          this.showNotification('error',response.message,"");
          return;
        }

        if(response.success===true){
          this.showNotification('success','User Creation Successfully',response.message);
        }

        //this.successMessage = 'Account created successfully!';

        // Registration completed successfully.
        // Close the modal only after backend confirmation.
        this.authenticated.emit(response);
        this.closeModal();
      },

      error: (error) => {
        this.isLoading = false;
        this.errorMessage =
          error.error?.message || 'Account creation failed.';
      }

    });
  }

  // ---------------- RESET OTP ----------------

  resetOtp(): void {

    this.stopTimer();

    this.otpSent = false;
    this.otp = '';
    this.remainingSeconds = 0;
    this.verificationToken = '';

    this.errorMessage = '';
    this.successMessage = '';
  }

  private resetOtpState(): void {
    this.resetOtp();
  }

  // ---------------- GOOGLE LOGIN ----------------

  googleLogin(): void {
    window.location.href =
      'http://localhost:8080/oauth2/authorization/google';
  }

}
