import { Routes } from '@angular/router';
import { CommunityComponent } from './features/community/community.component';
import { ExploreComponent } from './features/explore/explore.component';
import { LoginComponent } from './features/login/login.component';
import { ProfileComponent } from './features/profile/profile.component';
import { ShelfComponent } from './features/shelf/shelf.component';
import { WallComponent } from './features/wall/wall.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'explorar', component: ExploreComponent },
  { path: 'mural', component: WallComponent },
  { path: 'estante', component: ShelfComponent },
  { path: 'minha-estante', redirectTo: 'estante', pathMatch: 'full' },
  { path: 'comunidade', component: CommunityComponent },
  { path: 'perfil/:id', component: ProfileComponent },
  { path: '', redirectTo: 'explorar', pathMatch: 'full' },
  { path: '**', redirectTo: 'explorar' }
];
