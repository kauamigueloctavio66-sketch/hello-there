# Bingo INAPPI — requisitos para conexão ao Supabase

## O que a interface já demonstra
- Duas abas: **Minha cartela** e **Painel do sorteio**.
- Cadastro com CPF, data de nascimento, nome completo e endereço.
- Identificação de cadastro dentro da sessão demonstrativa.
- Cartela 5×5 com 24 números e espaço livre central.
- Acompanhamento dos números sorteados e marcação manual com check verde.
- Criação de rodada com nome, prêmio, regra horizontal/vertical/cartela cheia.
- Configuração para um ou vários ganhadores, com quantidade máxima de prêmios.
- Painel do apresentador com sorteio, histórico, desfazer, lista de possíveis ganhadores e ação de apagar todas as cartelas/zerar a rodada.
- Lista administrativa demonstrativa dos cadastros, com CPF mascarado.

## Limitação da versão atual
A interface está em modo de demonstração e mantém os dados apenas no estado da página. Ao atualizar o navegador, os dados são perdidos. Isso é intencional: CPF, data de nascimento e endereço não devem ser gravados em localStorage nem enviados a uma tabela sem autenticação, RLS e regras de acesso configuradas.

O painel administrativo tem um botão de entrada demonstrativo, não uma autenticação real. Não publicar como sistema de produção antes da integração.

## Modelo de dados recomendado

### participants
- id uuid primary key
- cpf_hash text unique not null (guardar hash/valor protegido; evitar CPF em texto aberto sempre que possível)
- cpf_last4 text not null
- birth_date date not null
- full_name text not null
- address text not null
- has_won boolean not null default false
- created_at timestamptz not null default now()
- updated_at timestamptz not null default now()

### bingo_rooms
- id uuid primary key
- title text not null
- status text not null check (status in ('draft','active','closed'))
- created_by uuid references auth.users
- created_at timestamptz not null default now()

### bingo_rounds
- id uuid primary key
- room_id uuid references bingo_rooms(id)
- round_number integer not null
- prize_title text not null
- winning_rule text not null check (winning_rule in ('horizontal','vertical','full'))
- allow_multiple_winners boolean not null default false
- winner_limit integer not null default 1 check (winner_limit >= 1)
- status text not null check (status in ('active','closed'))
- created_at timestamptz not null default now()

### bingo_cards
- id uuid primary key
- round_id uuid references bingo_rounds(id)
- participant_id uuid references participants(id)
- numbers jsonb not null
- created_at timestamptz not null default now()
- unique (round_id, participant_id)

### bingo_drawn_numbers
- id uuid primary key
- round_id uuid references bingo_rounds(id)
- number integer not null check (number between 1 and 75)
- draw_order integer not null
- created_at timestamptz not null default now()
- unique (round_id, number)
- unique (round_id, draw_order)

### bingo_winners
- id uuid primary key
- round_id uuid references bingo_rounds(id)
- card_id uuid references bingo_cards(id)
- participant_id uuid references participants(id)
- prize_title text not null
- winning_rule text not null
- awarded_at timestamptz not null default now()
- unique (round_id, participant_id)

## Regras obrigatórias no banco
1. Um CPF corresponde a um único cadastro.
2. Uma pessoa pode ter somente uma cartela por rodada: unique(round_id, participant_id).
3. Ao registrar um ganhador, atualizar participants.has_won = true. Esse bloqueio é global: a pessoa não poderá participar de nenhuma rodada futura.
4. Se allow_multiple_winners = false, aceitar no máximo um ganhador por rodada/prêmio.
5. Se allow_multiple_winners = true, aceitar até winner_limit ganhadores para o mesmo prêmio.
6. O sorteio de números deve acontecer em função/RPC transacional para impedir números repetidos em acessos simultâneos.
7. A operação de zerar rodada deve encerrar a rodada antiga, preservar participantes e vencedores e criar uma nova rodada sem cartelas nem números. Se o administrador pedir explicitamente apagar cartelas, fazer isso somente na rodada selecionada e registrar auditoria.
8. Não confiar em verificações feitas somente no React. Validar CPF, unicidade, elegibilidade, quantidade de ganhadores e regra de vitória no servidor.

## Segurança e privacidade
- Ativar RLS em todas as tabelas.
- Participante só consulta a própria cartela e dados próprios estritamente necessários.
- Outros participantes nunca podem consultar CPF, nascimento ou endereço.
- Painel administrativo exige usuário autenticado e papel admin validado no banco.
- Painel do apresentador exige papel presenter/admin.
- Não usar CPF + data de nascimento como único fator de autenticação: são dados pessoais que podem ser conhecidos por terceiros. Usar esses dados para localizar/confirmar cadastro e adicionar OTP, link mágico ou outro fator de acesso.
- Nunca colocar service_role key no frontend.
- Não registrar CPF/endereço em logs, URLs ou analytics.
- Definir aviso de privacidade, finalidade, controlador, contato institucional, prazo de retenção e canal para direitos LGPD antes de coletar dados reais.
- Se houver participação de crianças/adolescentes, validar o fluxo de autorização e tratamento com o responsável institucional/jurídico antes de abrir inscrições.

## Pedido para o Lovable
Conectar o protótipo do Bingo INAPPI ao Supabase seguindo o modelo acima, substituindo o estado local por repositórios/consultas reais. Criar migrations SQL, índices, constraints, RLS, funções RPC transacionais para criar cartela, sortear número, declarar ganhador e reiniciar rodada. Implementar autenticação de participantes e papéis admin/presenter. Não mudar as duas abas principais nem o visual aprovado. Garantir que a lista de cadastros com dados pessoais apareça somente para administradores autorizados. Não inserir credenciais nem dados pessoais reais no código.
