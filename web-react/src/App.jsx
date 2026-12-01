import { useEffect, useRef, useState } from "react";
import api from "./api/adafruitApi";
import "./App.css";

function App() {
  const [estadoLed, setEstadoLed] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);
  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState(null);
  const [novoLimite, setNovoLimite] = useState("");
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  async function atualizarDados() {
    if (ocupado.current) return;
    ocupado.current = true;

    try {
      try {
        const [respostaLED, respostaLDR] = await Promise.all([
          api.getLED(),
          api.getLuminosidade(),
        ]);
        const valorLED = String(respostaLED.data.value).trim().toLowerCase();
        const valorLDR = Number(respostaLDR.data.value);

        if (valorLED === "true" || valorLED === "false") {
          setEstadoLed(valorLED === "true");
        }
        if (Number.isFinite(valorLDR) && valorLDR >= 0 && valorLDR <= 100) {
          setLuminosidade(valorLDR);
        }
        setMensagem("Dados sincronizados");
      } catch (error) {
        setMensagem("Não foi possível consultar os feeds.");
      }

      // Os feeds do modo automático podem ainda não ter valores publicados
      try {
        const [respostaModo, respostaLimite] = await Promise.all([
          api.getModoAutomatico(),
          api.getLimiteLuz(),
        ]);
        const valorModo = String(respostaModo.data.value).trim().toLowerCase();
        const valorLimite = Number(respostaLimite.data.value);

        if (valorModo === "true" || valorModo === "false") {
          setModoAutomatico(valorModo === "true");
        }
        if (Number.isFinite(valorLimite) && valorLimite >= 0 && valorLimite <= 100) {
          setLimiteLuz(valorLimite);
        }
      } catch {
        // Mantém os últimos valores conhecidos
      }
    } finally {
      ocupado.current = false;
    }
  }

  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  async function alternarLed() {
    if (ocupado.current || estadoLed === null || modoAutomatico === true) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !estadoLed;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setEstadoLed(novoEstado);
      setMensagem("Comando enviado");
    } catch (error) {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function alternarModoAutomatico() {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    const novoModo = modoAutomatico !== true;

    try {
      await api.setModoAutomatico({ value: String(novoModo) });
      setModoAutomatico(novoModo);
      setMensagem(novoModo ? "Modo automático ativado" : "Modo manual ativado");
    } catch {
      setMensagem("Não foi possível alterar o modo automático.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function aplicarLimite(evento) {
    evento.preventDefault();
    if (ocupado.current) return;

    const valor = Number(novoLimite);
    if (novoLimite === "" || !Number.isInteger(valor) || valor < 0 || valor > 100) {
      setMensagem("Informe um limite entre 0 e 100.");
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setLimiteLuz({ value: String(valor) });
      setLimiteLuz(valor);
      setNovoLimite("");
      setMensagem("Limite de luz atualizado");
    } catch {
      setMensagem("Não foi possível enviar o limite.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      <a className="atalho" href="#conteudo">Ir para o conteúdo principal</a>

      <header className="topo">
        <h1>Controle de iluminação IoT</h1>
        <p>Controle do LED e monitoramento da luminosidade.</p>
      </header>

      <main id="conteudo" className="conteudo" tabIndex={-1}>
        <section className="card" aria-labelledby="secao-led">
          <h2 id="secao-led">Controle do LED</h2>

          {/* A mudança de estado pode ser anunciada pelo leitor de tela */}
          <p role="status" aria-live="polite">
            Estado atual: <strong>{estadoLed === null ? "Aguardando leitura" : estadoLed ? "Ligado" : "Desligado"}</strong>
          </p>

          {/* Rótulo fixo, com estado pressionado indicado pelo aria-pressed */}
          <button
            type="button"
            onClick={alternarLed}
            aria-pressed={estadoLed === true}
            aria-describedby={modoAutomatico === true ? "motivo-manual" : undefined}
            disabled={enviando || estadoLed === null || modoAutomatico === true}
            className="botao-principal"
          >
            Alternar LED
          </button>
          <p>{modoAutomatico === true ? "Comando manual indisponível no modo automático." : estadoLed === null ? "Aguardando sincronização." : estadoLed ? "Pressione para desligar." : "Pressione para ligar."}</p>

          {modoAutomatico === true && (
            <p id="motivo-manual" className="aviso">
              Modo automático ativo: o LED é controlado pela ESP32 conforme a luminosidade. Desative o modo automático para usar o controle manual.
            </p>
          )}
        </section>

        <section className="card" aria-labelledby="secao-ldr">
          <h2 id="secao-ldr">Luminosidade</h2>
          <p>
            Valor atual: <strong>{luminosidade === null ? "Aguardando leitura" : `${luminosidade}%`}</strong>
          </p>
          <p>
            Ambiente: <strong>{luminosidade === null ? "Não identificado" : luminosidade < 30 ? "Escuro" : "Claro"}</strong>
          </p>
        </section>

        <section className="card" aria-labelledby="secao-automatico">
          <h2 id="secao-automatico">Modo automático</h2>

          <p role="status" aria-live="polite">
            Modo atual: <strong>{modoAutomatico === null ? "Aguardando leitura" : modoAutomatico ? "Automático" : "Manual"}</strong>
          </p>
          <p>
            Limite atual: <strong>{limiteLuz === null ? "Aguardando leitura" : `${limiteLuz}%`}</strong>
          </p>

          <button
            type="button"
            onClick={alternarModoAutomatico}
            aria-pressed={modoAutomatico === true}
            disabled={enviando}
            className="botao-principal"
          >
            Modo automático
          </button>
          <p>{modoAutomatico === true ? "Pressione para voltar ao modo manual." : "Pressione para ativar o modo automático."}</p>

          <form className="formulario-limite" onSubmit={aplicarLimite}>
            <label htmlFor="limite-luz">Limite de luz (%)</label>
            <input
              id="limite-luz"
              name="limite-luz"
              type="number"
              min="0"
              max="100"
              step="1"
              value={novoLimite}
              onChange={(evento) => setNovoLimite(evento.target.value)}
              disabled={enviando}
            />
            <button type="submit" className="botao-principal" disabled={enviando}>
              Aplicar limite
            </button>
          </form>
        </section>

        <p className="mensagem" role="status" aria-live="polite">{mensagem}</p>
      </main>
    </>
  );
}

export default App;
