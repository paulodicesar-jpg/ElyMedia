import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { ExploreComponent } from './features/explore/explore.component';
import { LoginComponent } from './features/login/login.component';
import { ProfileComponent } from './features/profile/profile.component';
import { ShelfComponent } from './features/shelf/shelf.component';

const requireAuth: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'explorar', component: ExploreComponent, canActivate: [requireAuth] },
  { path: 'estante', component: ShelfComponent, canActivate: [requireAuth] },
  { path: 'minha-estante', redirectTo: 'estante', pathMatch: 'full' },
  { path: 'perfil/:id', component: ProfileComponent, canActivate: [requireAuth] },
  { path: '', redirectTo: 'estante', pathMatch: 'full' },
  { path: '**', redirectTo: 'estante' }
];
