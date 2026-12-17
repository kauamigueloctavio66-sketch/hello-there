# INAPPI Bingo — estrutura funcional para integração com Supabase

Esta especificação prepara a interface e as regras de negócio para integração posterior com Supabase. Até a integração, usar dados fictícios/mock em memória ou localStorage, claramente identificados como demonstração. Não armazenar dados pessoais reais em modo mock.

## Fluxo do participante

1. Primeira visita: apresentar ficha com nome completo, endereço (logradouro, número, complemento opcional, bairro, cidade, UF, CEP) e telefone.
2. Exibir aviso de privacidade antes do envio, com finalidade, controlador (INAPPI), contato institucional a preencher, prazo/critério de retenção e canal para exercer direitos. Consentimentos opcionais (ex.: comunicações futuras) separados e desmarcados por padrão. Não condicionar participação a consentimento opcional.
3. Após cadastro, abrir área do participante com perfil resumido e botão “Gerar nova cartela”.
4. Ao clicar, listar somente sorteios com status ativo e dentro do período de participação. Mostrar título, prêmio, regra, abertura/encerramento e status de elegibilidade.
5. Ao selecionar um sorteio, verificar participação existente. Uma pessoa pode ter no máximo uma cartela por sorteio. Exibir cartela vinculada ao sorteio.
6. Manter histórico de sorteios participados, cartelas, datas e resultados. Permitir atualizar dados cadastrais, com trilha de auditoria quando integrado.
7. Cadastro persistente é identificado por participant_id; não usar nome/telefone como chave de segurança. Planejar autenticação/identificação segura e recuperação de acesso na integração, sem senha compartilhada ou login baseado apenas em dados pessoais.

## Fluxo do administrador/apresentador

- Área administrativa protegida por autenticação e autorização no servidor/banco (não por senha fixa no frontend).
- Criar/editar/ativar/desativar/encerrar sorteios.
- Campos do sorteio: nome, descrição, prêmio, regra de vitória configurável, data/hora de início e fim, status, limite de cartelas (opcional).
- Regras iniciais suportadas: uma linha horizontal, uma coluna vertical, cartela cheia. A regra e o prêmio são configurados por sorteio, não fixos no código.
- Painel do apresentador: sorteio selecionado, números sorteados, histórico, participantes, cartelas, vencedores e ação “Encerrar/zerar rodada” com confirmação explícita.
- “Zerar” deve encerrar a rodada/sorteio e iniciar uma nova entidade/rodada, preservando histórico e relações. Nunca apagar participantes nem histórico para simular uma nova rodada.
- Marcação na cartela: ícone de check verde pequeno no canto superior da célula, sem cobrir o número.

## Regras de participação e vencedores

- Unicidade: UNIQUE (participant_id, draw_id) na tabela de participações/cartelas.
- Cada cartela pertence a exatamente um participante e um sorteio.
- Ao declarar vencedor, registrar winner_at, regra concluída e prêmio; impedir nova cartela no mesmo sorteio.
- Política de bloqueio de ganhadores deve ser configurável/confirmada pelo INAPPI. Implementação padrão recomendada: bloqueio somente no sorteio em que ganhou; permitir outros sorteios, salvo política institucional aprovada diferente.
- Validar todas as regras no banco/RPC/Edge Function; não confiar em validação somente no navegador.

## Modelo de dados sugerido

### participants
- id uuid primary key
- full_name text not null
- address_line, address_number, address_complement, neighborhood, city, state, postal_code text
- phone text not null
- created_at, updated_at timestamptz
- privacy_notice_version text; privacy_notice_accepted_at timestamptz
- optional_marketing_consent boolean default false; optional_marketing_consent_at timestamptz nullable

### draws
- id uuid primary key
- title text not null
- description text
- prize text not null
- winning_rule text not null (horizontal_line | vertical_line | full_card)
- starts_at, ends_at timestamptz
- status text (draft | active | paused | closed)
- created_by uuid references auth.users
- created_at, updated_at timestamptz

### participations
- id uuid primary key
- participant_id uuid references participants
- draw_id uuid references draws
- card_numbers jsonb not null
- status text (active | winner | withdrawn)
- joined_at timestamptz
- winner_at timestamptz nullable
- winning_rule text nullable
- UNIQUE(participant_id, draw_id)

### draw_numbers
- id uuid primary key
- draw_id uuid references draws
- number integer not null check (number between 1 and 75)
- sequence integer not null
- drawn_at timestamptz
- UNIQUE(draw_id, number)
- UNIQUE(draw_id, sequence)

### admin_roles
- user_id uuid primary key references auth.users
- role text not null check (role in ('admin','presenter'))

## Segurança / RLS

- Ativar RLS em todas as tabelas.
- Nunca expor service_role key no frontend.
- Participante só pode ler/atualizar o próprio cadastro e ler suas próprias participações/cartelas; não pode ler endereço/telefone de terceiros.
- Participante não pode inserir ou alterar vencedores, números sorteados, status de sorteio ou regras.
- Operações críticas (criar cartela, sortear número, declarar vencedor, encerrar/abrir rodada) devem ser RPCs/Edge Functions com checagem de identidade e papel.
- Somente admin gerencia sorteios e papéis; presenter opera sorteios conforme permissão.
- Painel administrativo lista dados pessoais apenas para perfis autorizados, com registro de acesso quando possível.
- Dados pessoais não devem ser colocados em logs, analytics, URLs ou mensagens de erro.
- Criar política de retenção e rotina de exclusão/anonimização conforme orientação institucional e LGPD.

## Modo de demonstração antes do banco

- Criar camada de repositório/serviço com interface tipada (ParticipantRepository, DrawRepository, ParticipationRepository).
- Implementação MockRepository com dados fictícios; trocar por SupabaseRepository depois sem reescrever componentes.
- Exibir faixa “Modo demonstração — dados não salvos no sistema institucional”.
- Não coletar nem persistir dados reais no localStorage. No mock, aceitar dados fictícios e limpar ao recarregar, preferencialmente.
- Estados de loading, vazio, erro, sucesso e confirmação em todas as operações.

## Critérios de aceite

- Participante preenche ficha uma única vez e pode escolher entre vários sorteios ativos.
- Sorteios inativos/encerrados não aparecem como opção de nova cartela.
- Uma cartela por participante por sorteio, inclusive com duas abas/dispositivos após integração.
- Histórico mantém vínculo participante ↔ sorteio ↔ cartela ↔ resultado.
- Apresentador só acessa painel com autorização real.
- Reiniciar/encerrar não apaga cadastros nem histórico.
- Interface responsiva, acessível e com check verde discreto em cada número marcado.
