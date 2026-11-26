import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isFirebaseConfigured } from '../../environments/environment';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePage {
  protected readonly firebaseConfigured = isFirebaseConfigured;
  protected readonly currentYear = new Date().getFullYear();
}
