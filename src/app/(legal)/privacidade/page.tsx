import type { Metadata } from "next";
import Link from "next/link";

import { Dado, Documento, LinkExterno, Lista, Secao, Subtitulo } from "@/modules/legal/documento";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o Sincro trata os dados das psicólogas e dos pacientes, conforme a LGPD.",
  // Precisa ser encontrável: o Google exige a política pública para verificar o app.
  robots: { index: true, follow: true },
};

const INDICE = [
  { id: "quem-somos", titulo: "Quem somos e quem decide sobre os dados" },
  { id: "dados", titulo: "Quais dados tratamos" },
  { id: "finalidades", titulo: "Para que usamos e com qual base legal" },
  { id: "nao-fazemos", titulo: "O que nunca fazemos" },
  { id: "google", titulo: "Integração com o Google Agenda" },
  { id: "compartilhamento", titulo: "Com quem compartilhamos" },
  { id: "armazenamento", titulo: "Onde guardamos e como protegemos" },
  { id: "retencao", titulo: "Por quanto tempo guardamos" },
  { id: "direitos", titulo: "Seus direitos e os dos pacientes" },
  { id: "cookies", titulo: "Cookies" },
  { id: "menores", titulo: "Crianças e adolescentes" },
  { id: "mudancas", titulo: "Mudanças nesta política" },
  { id: "contato", titulo: "Contato e encarregado (DPO)" },
];

const numero = (id: string) => INDICE.findIndex((s) => s.id === id) + 1;

export default function PrivacidadePage() {
  return (
    <Documento
      titulo="Política de privacidade"
      outro={{ href: "/termos", label: "Termos de uso" }}
      indice={INDICE}
      resumo={
        <>
          <p>
            O Sincro ajuda psicólogas autônomas a organizar agenda, pacientes e finanças. Os dados dos pacientes são da
            psicóloga e dos próprios pacientes, não nossos: <strong>quem decide sobre eles é a psicóloga</strong>, e nós
            só guardamos e processamos esses dados para que o sistema funcione.
          </p>
          <p>
            Os dados ficam em servidores no Brasil (São Paulo), separados por conta, protegidos por criptografia. Não
            vendemos dados, não mostramos anúncios e não usamos dados de pacientes para treinar inteligência artificial.
          </p>
        </>
      }
    >
      <Secao id="quem-somos" numero={numero("quem-somos")} titulo="Quem somos e quem decide sobre os dados">
        <p>
          O Sincro é oferecido por <Dado campo="nome" />, inscrito(a) no <Dado campo="documento" />, com endereço em{" "}
          <Dado campo="endereco" /> (“Sincro”, “nós”).
        </p>
        <p>
          A Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018) separa dois papéis, e eles mudam conforme o dado:
        </p>
        <Lista>
          <li>
            <strong>Dados da sua conta</strong> (você, psicóloga que usa o Sincro): o Sincro é o{" "}
            <strong>controlador</strong>. Decidimos como tratá-los e respondemos por isso.
          </li>
          <li>
            <strong>Dados dos seus pacientes e atendimentos</strong>, que você cadastra:{" "}
            <strong>você é a controladora</strong> e o Sincro é o <strong>operador</strong>. Tratamos esses dados apenas
            para prestar o serviço, conforme as suas instruções e os{" "}
            <Link href="/termos" className="font-semibold text-brand underline underline-offset-4">
              termos de uso
            </Link>
            .
          </li>
        </Lista>
        <p>
          O Sincro é uma ferramenta de gestão administrativa e financeira. <strong>Não é prontuário eletrônico</strong>{" "}
          e não foi feito para guardar registros clínicos do atendimento psicológico.
        </p>
      </Secao>

      <Secao id="dados" numero={numero("dados")} titulo="Quais dados tratamos">
        <Subtitulo>Da psicóloga (titular da conta)</Subtitulo>
        <Lista>
          <li>Nome, e-mail e senha (guardamos só uma versão cifrada da senha, que nem nós conseguimos ler).</li>
          <li>
            Dados do seu perfil profissional, se você preencher: como se apresenta, registro no conselho,
            especialidades, abordagem, público, apresentação curta, telefone e e-mail de trabalho, site, Instagram e
            chave PIX. Ficam visíveis só para você, dentro do Sincro.
          </li>
          <li>
            Dados do consultório: nome e endereço dos consultórios, serviços, valores, custos e taxas que você
            cadastrar.
          </li>
          <li>
            Registros técnicos de acesso: endereço IP, data e hora, navegador e páginas acessadas, que o Marco Civil da
            Internet (Lei nº 12.965/2014) nos obriga a guardar.
          </li>
        </Lista>
        <Subtitulo>Dos pacientes (cadastrados pela psicóloga)</Subtitulo>
        <Lista>
          <li>Nome (único dado obrigatório).</li>
          <li>
            Se você quiser: telefone, e-mail, endereço, links de documentos, links úteis e anotações administrativas.
          </li>
          <li>
            Atendimentos: data, horário, duração, serviço, se foi online ou presencial, plano de saúde ou plataforma
            intermediária, situação (agendado, realizado, falta) e valores e pagamentos.
          </li>
        </Lista>
        <p>
          O simples fato de alguém ser paciente de psicologia é um <strong>dado pessoal sensível</strong>, ligado à
          saúde (art. 5º, II, e art. 11 da LGPD). Por isso aplicamos a todos os dados de pacientes o nível mais alto de
          proteção do sistema.
        </p>
        <Subtitulo>Do Google, se você conectar a sua agenda</Subtitulo>
        <p>
          Seu e-mail da conta Google e as permissões descritas na seção{" "}
          <a href="#google" className="font-semibold text-brand underline underline-offset-4">
            Integração com o Google Agenda
          </a>
          . A integração é opcional.
        </p>
      </Secao>

      <Secao id="finalidades" numero={numero("finalidades")} titulo="Para que usamos e com qual base legal">
        <Subtitulo>Dados da sua conta</Subtitulo>
        <Lista>
          <li>
            Criar e manter a conta, permitir o login, mostrar suas telas e cálculos e dar suporte:{" "}
            <strong>execução de contrato</strong> (art. 7º, V).
          </li>
          <li>
            Guardar registros de acesso por 6 meses e atender autoridades:{" "}
            <strong>cumprimento de obrigação legal</strong> (art. 7º, II, e art. 15 do Marco Civil da Internet).
          </li>
          <li>
            Proteger o sistema contra fraudes e acessos indevidos e enviar avisos importantes sobre o serviço:{" "}
            <strong>legítimo interesse</strong> (art. 7º, IX), sempre respeitando os seus direitos.
          </li>
        </Lista>
        <Subtitulo>Dados dos pacientes</Subtitulo>
        <p>
          Usamos esses dados <strong>somente</strong> para guardar, organizar e mostrar a você as informações que você
          mesma cadastrou: agenda, perfis, histórico de atendimentos e financeiro, e, se você ativar, para enviar o
          horário dos atendimentos ao seu Google Agenda.
        </p>
        <p>
          Como controladora, cabe a você definir a base legal e informar seus pacientes. Na prática clínica, as bases
          mais comuns são a <strong>tutela da saúde</strong> por profissional de saúde (art. 11, II, “f”) e o{" "}
          <strong>cumprimento de obrigação legal ou regulatória</strong> (art. 11, II, “a”), como as regras do Conselho
          Federal de Psicologia sobre registro dos serviços prestados.
        </p>
      </Secao>

      <Secao id="nao-fazemos" numero={numero("nao-fazemos")} titulo="O que nunca fazemos">
        <Lista>
          <li>Vender, alugar ou trocar dados, seus ou dos seus pacientes.</li>
          <li>Usar dados para publicidade, perfis de marketing ou anúncios.</li>
          <li>Usar dados de pacientes ou dados vindos do Google para treinar modelos de inteligência artificial.</li>
          <li>Entrar em contato com seus pacientes.</li>
          <li>
            Abrir dados de pacientes sem necessidade. Pessoas da nossa equipe só acessam esses dados quando você pede
            (por exemplo, num atendimento de suporte), quando é preciso para investigar um problema de segurança ou
            quando a lei obriga.
          </li>
          <li>
            Registrar nome, contato ou anotações de pacientes em registros técnicos (logs) ou ferramentas de erro.
          </li>
        </Lista>
      </Secao>

      <Secao id="google" numero={numero("google")} titulo="Integração com o Google Agenda">
        <p>
          Se você escolher conectar sua conta Google, o Sincro pede apenas as permissões mínimas para a integração
          funcionar:
        </p>
        <Lista>
          <li>
            <strong>Seu e-mail do Google</strong> (escopos <code>openid</code> e <code>email</code>), para mostrar qual
            conta está conectada.
          </li>
          <li>
            <strong>Agendas criadas pelo app</strong> (<code>calendar.app.created</code>): o Sincro cria uma agenda
            chamada “Sincro” na sua conta e cria, altera e apaga eventos <strong>somente nela</strong>. Não temos acesso
            às suas outras agendas nem ao conteúdo dos seus outros eventos.
          </li>
          <li>
            <strong>Livre/ocupado</strong> (<code>calendar.freebusy</code>): lemos só os períodos em que você está
            ocupada na agenda principal, sem título, descrição, local ou convidados, para mostrar esses horários na
            agenda do Sincro e evitar conflitos.
          </li>
        </Lista>
        <p>
          <strong>O que enviamos ao Google:</strong> eventos com o título “Atendimento” ou “Atendimento online”, o
          horário e a duração, marcados como privados e sem convidados. O nome do paciente nunca é enviado. As iniciais
          só vão se você ativar essa opção.
        </p>
        <p>
          <strong>Como guardamos:</strong> as chaves de acesso que o Google nos entrega (tokens) ficam cifradas no nosso
          banco de dados, no Brasil, e só o servidor do Sincro consegue usá-las. Os horários ocupados lidos do Google
          são usados para montar a tela e não são guardados como atendimentos.
        </p>
        <p>
          <strong>Como desconectar:</strong> em Ajustes, no Sincro, ou a qualquer momento em{" "}
          <LinkExterno href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</LinkExterno>.
          Ao desconectar, apagamos as chaves de acesso. A agenda “Sincro” continua na sua conta Google, e você pode
          apagá-la por lá.
        </p>
        <div className="rounded-xl border border-line bg-surface-raised p-4">
          <p>
            <strong>Uso limitado.</strong> O uso e a transferência, para qualquer outro aplicativo, de informações
            recebidas das APIs do Google seguem a{" "}
            <LinkExterno href="https://developers.google.com/terms/api-services-user-data-policy">
              Política de Dados do Usuário dos Serviços de API do Google
            </LinkExterno>
            , incluindo os requisitos de Uso Limitado. Isso significa que os dados do Google:
          </p>
          <Lista className="mt-2">
            <li>são usados só para oferecer e melhorar a integração com a agenda que você vê no Sincro;</li>
            <li>
              não são transferidos a terceiros, exceto quando necessário para oferecer essa função, para cumprir a lei
              ou numa fusão ou aquisição, com aviso a você;
            </li>
            <li>não são usados para publicidade, nem vendidos, nem usados para avaliar crédito;</li>
            <li>
              não são lidos por pessoas, exceto com seu consentimento expresso, para investigar segurança ou abuso, para
              cumprir a lei, ou de forma agregada e anônima para operar o serviço;
            </li>
            <li>não são usados para criar, treinar ou melhorar modelos de inteligência artificial.</li>
          </Lista>
          <p lang="en" className="mt-3 text-sm text-ink-muted">
            Sincro’s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
            <LinkExterno href="https://developers.google.com/terms/api-services-user-data-policy#additional_requirements_for_specific_api_scopes">
              Google API Services User Data Policy
            </LinkExterno>
            , including the Limited Use requirements.
          </p>
        </div>
      </Secao>

      <Secao id="compartilhamento" numero={numero("compartilhamento")} titulo="Com quem compartilhamos">
        <p>
          Para funcionar, o Sincro usa alguns fornecedores (suboperadores). Cada um recebe só o necessário e está
          obrigado por contrato a proteger os dados:
        </p>
        <Lista>
          <li>
            <strong>Supabase</strong> (Supabase Inc.): banco de dados e login. Os dados ficam na região de São Paulo,
            Brasil.
          </li>
          <li>
            <strong>Vercel</strong> (Vercel Inc.): hospedagem do site, configurada para rodar na região de São Paulo,
            Brasil.
          </li>
          <li>
            <strong>Resend</strong> (Resend, Inc.): envio dos e-mails da conta (confirmação de cadastro, recuperação e
            troca de senha, troca de e-mail), processados na região de São Paulo, Brasil. Esses e-mails contêm só o seu
            endereço e o link, nunca dados de pacientes.
          </li>
          <li>
            <strong>Google</strong>: só se você ativar a integração com o Google Agenda, nos termos da seção anterior.
          </li>
        </Lista>
        <p>
          <strong>Transferência internacional:</strong> embora os dados fiquem armazenados no Brasil, esses fornecedores
          são empresas estrangeiras, e algumas operações (como suporte técnico e registros de funcionamento) podem
          acontecer fora do país. Quando isso ocorre, exigimos garantias previstas no art. 33 da LGPD e na
          regulamentação da ANPD, como cláusulas contratuais padrão.
        </p>
        <p>
          Também podemos compartilhar dados quando a lei ou uma ordem judicial obrigar, sempre no limite do que for
          exigido.
        </p>
      </Secao>

      <Secao id="armazenamento" numero={numero("armazenamento")} titulo="Onde guardamos e como protegemos">
        <Lista>
          <li>Servidores no Brasil (São Paulo).</li>
          <li>Conexão sempre cifrada (HTTPS/TLS) e dados cifrados no armazenamento.</li>
          <li>
            Cada conta tem seu próprio espaço de trabalho, isolado no banco de dados por regras de acesso: uma psicóloga
            nunca vê dados de outra.
          </li>
          <li>Senhas fortes obrigatórias e proteção contra senhas já vazadas.</li>
          <li>Chaves de acesso do Google cifradas com AES-256, com a chave guardada só no servidor.</li>
          <li>Acesso da equipe restrito ao mínimo necessário.</li>
        </Lista>
        <p>
          Nenhum sistema é 100% invulnerável. Se acontecer um incidente de segurança que possa trazer risco ou dano
          relevante, avisaremos você sem demora indevida, com as informações de que você precisa para avaliar o caso e,
          se for o caso, comunicar a Autoridade Nacional de Proteção de Dados (ANPD) e seus pacientes. Quando o
          incidente envolver dados da sua conta, nós mesmos faremos a comunicação à ANPD, nos prazos que ela define.
        </p>
      </Secao>

      <Secao id="retencao" numero={numero("retencao")} titulo="Por quanto tempo guardamos">
        <Lista>
          <li>Enquanto sua conta estiver ativa, guardamos os dados para que você possa usá-los.</li>
          <li>
            Dados que você apaga ou arquiva no app seguem o que a tela indica. Anotações administrativas de pacientes
            podem ser apagadas a qualquer momento.
          </li>
          <li>
            Se você encerrar a conta, apagamos os seus dados e os dos seus pacientes em até 30 dias. Cópias de segurança
            são sobrescritas automaticamente em até 90 dias.
          </li>
          <li>Registros de acesso são guardados por 6 meses, como exige o Marco Civil da Internet.</li>
          <li>
            Podemos manter por mais tempo apenas o que a lei exigir, como registros de pagamento da assinatura, quando
            houver.
          </li>
        </Lista>
        <p>
          <strong>Atenção, psicóloga:</strong> as regras do Conselho Federal de Psicologia pedem que você guarde os
          registros dos serviços prestados por pelo menos 5 anos. Antes de encerrar a conta, peça a exportação dos seus
          dados. Como o Sincro não é prontuário, ele não substitui o seu registro documental obrigatório.
        </p>
      </Secao>

      <Secao id="direitos" numero={numero("direitos")} titulo="Seus direitos e os dos pacientes">
        <p>Pela LGPD (art. 18), todo titular de dados pode pedir:</p>
        <Lista>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos, inexatos ou desatualizados;</li>
          <li>anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desacordo com a lei;</li>
          <li>portabilidade dos dados a outro fornecedor;</li>
          <li>informação sobre com quem compartilhamos os dados;</li>
          <li>revogação do consentimento, quando ele for a base do tratamento;</li>
          <li>revisão de decisões tomadas só por meios automatizados (o Sincro não toma decisões assim).</li>
        </Lista>
        <p>
          <strong>Psicólogas:</strong> escreva para <Dado campo="encarregadoEmail" />. Muitos dados você mesma pode ver
          e corrigir no app. Respondemos em até 15 dias.
        </p>
        <p>
          <strong>Pacientes:</strong> quem decide sobre os seus dados é a sua psicóloga, então o primeiro contato é com
          ela. Se você escrever para nós, encaminharemos o pedido a ela e a ajudaremos a responder.
        </p>
        <p>
          Você também pode reclamar à{" "}
          <LinkExterno href="https://www.gov.br/anpd">Autoridade Nacional de Proteção de Dados (ANPD)</LinkExterno>.
        </p>
      </Secao>

      <Secao id="cookies" numero={numero("cookies")} titulo="Cookies">
        <p>
          Usamos apenas <strong>cookies essenciais</strong>: os que mantêm você conectada com segurança e os que
          protegem o processo de conexão com o Google. Sem eles, o login não funciona. Não usamos cookies de
          publicidade, de rastreamento nem de análise de terceiros.
        </p>
      </Secao>

      <Secao id="menores" numero={numero("menores")} titulo="Crianças e adolescentes">
        <p>
          A conta no Sincro é só para profissionais maiores de 18 anos. Se você atende crianças ou adolescentes, os
          dados deles devem ser tratados no melhor interesse deles (art. 14 da LGPD), e cabe a você obter as
          autorizações dos responsáveis exigidas pela lei e pelo Código de Ética Profissional do Psicólogo.
        </p>
      </Secao>

      <Secao id="mudancas" numero={numero("mudancas")} titulo="Mudanças nesta política">
        <p>
          Podemos atualizar esta política quando o Sincro mudar ou a lei exigir. A data no topo mostra a versão atual.
          Se a mudança for relevante, avisaremos por e-mail ou dentro do app antes de ela valer.
        </p>
      </Secao>

      <Secao id="contato" numero={numero("contato")} titulo="Contato e encarregado (DPO)">
        <Lista>
          <li>
            Encarregado pelo tratamento de dados pessoais: <Dado campo="encarregadoNome" />, e-mail{" "}
            <Dado campo="encarregadoEmail" />.
          </li>
          <li>
            Dúvidas gerais e suporte: <Dado campo="emailContato" />.
          </li>
        </Lista>
      </Secao>
    </Documento>
  );
}
