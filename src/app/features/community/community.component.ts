import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChatService } from '../../core/services/chat.service';

@Component({
  selector: 'app-community',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-card community-page">
      <header class="community-header">
        <div>
          <h1>Comunidade & Chat</h1>
          <p class="subtitle">Escolha um membro à esquerda para trocar mensagens diretas.</p>
        </div>
      </header>

      <div class="chat-layout">
        <aside class="members-pane" aria-label="Membros da comunidade">
          @for (member of chat.members(); track member.id) {
            <button
              type="button"
              class="member-item"
              [class.active]="chat.selectedMember().id === member.id"
              (click)="chat.selectMember(member.id)"
            >
              <div class="member-name">{{ member.name }}</div>
              <div class="member-status">{{ member.status }}</div>
            </button>
          }
        </aside>

        <div class="conversation-pane">
          @if (chat.selectedMember(); as activeMember) {
            <div class="conversation-header">
              <div>
                <h2 class="conversation-title">{{ activeMember.name }}</h2>
                <p class="conversation-meta">{{ activeMember.favoriteMedia }}</p>
              </div>
              <a class="btn-secondary profile-link" [routerLink]="['/perfil', activeMember.handle]">
                Ver perfil
              </a>
            </div>

            <div class="messages-list">
              @if (chat.currentMessages().length === 0) {
                <p class="empty-chat">Nenhuma mensagem ainda. Envie a primeira abaixo.</p>
              } @else {
                @for (msg of chat.currentMessages(); track msg.id) {
                  <div
                    class="message-bubble"
                    [class.mine]="msg.sender === 'me'"
                    [class.theirs]="msg.sender === 'them'"
                  >
                    <p class="message-text">{{ msg.text }}</p>
                    <span class="message-time">{{ msg.time }}</span>
                  </div>
                }
              }
            </div>

            <form class="message-form" (submit)="onSend($event)">
              <input
                type="text"
                class="message-input"
                [value]="draftMessage()"
                (input)="onDraftInput($event)"
                [placeholder]="'Enviar mensagem para ' + activeMember.name + '...'"
                aria-label="Digite sua mensagem"
              />
              <button
                type="submit"
                class="btn-send"
                [disabled]="!draftMessage().trim()"
              >
                Enviar
              </button>
            </form>
          }
        </div>
      </div>
    </section>
  `,
  styles: [`
    h1 { margin: 0 0 6px; font-size: 1.75rem; }
    .subtitle { margin: 0 0 22px; color: #94a3b8; }
    .chat-layout {
      display: grid;
      grid-template-columns: 280px 1fr;
      gap: 18px;
      min-height: 440px;
    }
    @media (max-width: 780px) {
      .chat-layout { grid-template-columns: 1fr; }
    }
    .members-pane {
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 12px;
    }
    .member-item {
      text-align: left;
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 8px;
      padding: 12px;
      color: #f8fafc;
      cursor: pointer;
    }
    .member-item:hover { border-color: #334155; background: #1e293b; }
    .member-item.active {
      border-color: #f59e0b;
      background: rgba(245, 158, 11, 0.12);
    }
    .member-name { font-weight: 700; font-size: 0.95rem; }
    .member-status { font-size: 0.82rem; color: #94a3b8; margin-top: 3px; }
    .conversation-pane {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 10px;
      padding: 18px;
      gap: 14px;
    }
    .conversation-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid #1e293b;
    }
    .conversation-title { margin: 0; font-size: 1.2rem; }
    .conversation-meta { margin: 4px 0 0; font-size: 0.85rem; color: #94a3b8; }
    .profile-link { margin-top: 0; }
    .messages-list {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 300px;
      overflow-y: auto;
      padding-right: 4px;
    }
    .empty-chat { color: #64748b; margin: auto 0; text-align: center; }
    .message-bubble {
      max-width: 75%;
      padding: 10px 14px;
      border-radius: 10px;
    }
    .message-bubble.theirs {
      align-self: flex-start;
      background: #1e293b;
      color: #f8fafc;
    }
    .message-bubble.mine {
      align-self: flex-end;
      background: #f59e0b;
      color: #0f172a;
    }
    .message-text { margin: 0; font-size: 0.92rem; line-height: 1.4; }
    .message-time {
      display: block;
      margin-top: 4px;
      font-size: 0.72rem;
      opacity: 0.75;
      text-align: right;
    }
    .message-form {
      display: flex;
      gap: 10px;
    }
    .message-input {
      flex: 1;
      padding: 11px 14px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #111827;
      color: #f8fafc;
    }
    .btn-send {
      padding: 11px 18px;
      border-radius: 8px;
      border: none;
      background: #f59e0b;
      color: #0f172a;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-send:disabled { opacity: 0.45; cursor: not-allowed; }
  `]
})
export class CommunityComponent {
  protected readonly chat = inject(ChatService);
  protected readonly draftMessage = signal('');

  onDraftInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.draftMessage.set(input.value);
  }

  onSend(event: Event): void {
    event.preventDefault();
    if (this.chat.sendMessage(this.draftMessage())) {
      this.draftMessage.set('');
    }
  }
}
