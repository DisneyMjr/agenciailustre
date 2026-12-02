import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { IlustreMark } from "./brand-mark";

export const whatsapp =
  "https://wa.me/5537999129477?text=Ol%C3%A1!%20Quero%20conversar%20sobre%20um%20projeto%20com%20a%20Ilustre.";

export function AgencyHero() {
  return (
    <section
      className="hero hero--film home-hero"
      aria-labelledby="il-hero-title"
      data-enter
    >
      <div className="wrap home-wrap">
        <div className="home-hero-frame" data-visual>
          <div className="home-hero-media hero__media">
            <img
              src="/images/ilustre-editorial.jpg"
              alt="Retrato editorial conceitual em preto e branco"
              width="1536"
              height="1024"
              fetchPriority="high"
            />
          </div>
          <div className="home-hero-copy">
            <p className="home-label">Estúdio de estratégia e criação</p>
            <h1 id="il-hero-title">Design para marcas em movimento.</h1>
            <p className="hero__lead">
              A Ilustre cria identidades visuais, campanhas e sites para
              empresas que querem apresentar melhor o que fazem.
            </p>
            <div className="btn-row home-actions">
              <a className="btn btn--primary home-button" href="#contato">
                Conte sobre seu projeto{" "}
                <ArrowUpRight size={18} aria-hidden="true" />
              </a>
              <a className="m-link home-text-link" href="#trabalhos">
                Ver trabalhos <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="home-hero-mark" aria-hidden="true">
            <IlustreMark size={76} />
          </div>
        </div>
      </div>
    </section>
  );
}

const services = [
  {
    title: "Estratégia de marca",
    text: "Diagnóstico, posicionamento e tom de voz para definir o que sua empresa precisa dizer e para quem.",
  },
  {
    title: "Identidade visual",
    text: "Logotipo, direção de arte e peças gráficas que dão à sua marca uma linguagem fácil de reconhecer.",
  },
  {
    title: "Conteúdo e campanhas",
    text: "Planejamento editorial, criação para redes sociais e campanhas para apresentar sua marca, seus produtos e suas ideias.",
  },
  {
    title: "Sites e interfaces",
    text: "Sites institucionais, páginas de campanha e interfaces para facilitar o próximo passo de quem visita.",
  },
];

export function AgencyServices() {
  return (
    <section
      className="il-services home-services home-panel"
      id="servicos"
      aria-labelledby="home-services-title"
    >
      <div className="wrap home-wrap home-split">
        <div>
          <h2 id="home-services-title">O que fazemos</h2>
          <p className="home-lead">
            Da primeira conversa ao material que vai para a rua, para o feed ou
            para o seu site.
          </p>
        </div>
        <div className="home-service-list">
          {services.map((service) => (
            <details key={service.title}>
              <summary>
                <span>{service.title}</span>
                <Plus size={22} aria-hidden="true" />
              </summary>
              <p>{service.text}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AgencyAbout() {
  return (
    <section
      className="home-about home-panel"
      id="sobre"
      aria-labelledby="home-about-title"
      data-moment="word-highlight"
    >
      <div className="wrap home-wrap home-about-inner">
        <h2 className="home-label" id="home-about-title">
          A agência
        </h2>
        <p className="mo-wh__text">
          A gente começa ouvindo o que sua empresa faz de melhor. Daí nasce o
          <strong> jeito de contar essa história</strong>, do primeiro anúncio
          ao site que recebe seus clientes.
        </p>
        <a className="m-link home-text-link" href="#processo">
          Conhecer o processo <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

const steps = [
  {
    title: "Conversamos",
    text: "Entendemos seu momento, seu público e o que o projeto precisa resolver.",
  },
  {
    title: "Traçamos o caminho",
    text: "Combinamos a direção criativa, as entregas e os prazos antes de produzir.",
  },
  {
    title: "Criamos e revisamos",
    text: "Você acompanha as propostas e aprova os materiais pelo portal.",
  },
  {
    title: "Entregamos",
    text: "Organizamos os arquivos finais e orientamos como usar cada peça.",
  },
];

export function AgencyProcess() {
  return (
    <section
      className="home-process home-panel"
      id="processo"
      aria-labelledby="home-process-title"
    >
      <div className="wrap home-wrap">
        <h2 id="home-process-title">Como seu projeto ganha forma</h2>
        <ol className="home-steps">
          {steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
