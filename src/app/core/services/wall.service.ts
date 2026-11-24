import { Injectable, signal } from '@angular/core';
import { MediaCategory } from './catalog.service';

export interface WallPost {
  id: string;
  author: string;
  handle: string;
  category: MediaCategory;
  content: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
}

const INITIAL_POSTS: WallPost[] = [
  {
    id: 'post-1',
    author: 'Paulo Cesar',
    handle: 'paulo-cesar',
    category: 'books',
    content: 'Recomeçando a estante do ElyMedia com Clean Code. Qual livro ou jogo vocês estão acompanhando nesta semana?',
    createdAt: 'Agora mesmo',
    likes: 3,
    likedByMe: false
  },
  {
    id: 'post-2',
    author: 'Marina Silva',
    handle: 'marina-silva',
    category: 'games',
    content: 'Zerei Hades de novo tentando subir o nível de calor. A trilha e o ritmo das corridas continuam impecáveis.',
    createdAt: 'Há 25 min',
    likes: 5,
    likedByMe: true
  },
  {
    id: 'post-3',
    author: 'Lucas Andrade',
    handle: 'lucas-andrade',
    category: 'movies',
    content: 'Revendo Duna: Parte 2 no fim de semana — o som e a fotografia pedem tela grande.',
    createdAt: 'Há 1 h',
    likes: 2,
    likedByMe: false
  }
];

@Injectable({ providedIn: 'root' })
export class WallService {
  readonly posts = signal<WallPost[]>(INITIAL_POSTS);

  addPost(content: string, category: MediaCategory): boolean {
    const trimmed = content.trim();
    if (!trimmed) return false;

    const newPost: WallPost = {
      id: `post-${Date.now()}`,
      author: 'Paulo Cesar',
      handle: 'paulo-cesar',
      category,
      content: trimmed,
      createdAt: 'Agora',
      likes: 0,
      likedByMe: false
    };

    this.posts.update((current) => [newPost, ...current]);
    return true;
  }

  toggleLike(postId: string): void {
    this.posts.update((current) =>
      current.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.likedByMe;
        const nextLikes = nextLiked ? post.likes + 1 : Math.max(0, post.likes - 1);
        return { ...post, likedByMe: nextLiked, likes: nextLikes };
      })
    );
  }

  deletePost(postId: string): void {
    this.posts.update((current) => current.filter((post) => post.id !== postId));
  }
}
