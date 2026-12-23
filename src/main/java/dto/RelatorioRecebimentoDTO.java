package dto;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

public class RelatorioRecebimentoDTO {
    public boolean ok = true;
    public MetaDTO meta = new MetaDTO();
    public KpisDTO kpis = new KpisDTO();
    public List<FilialResumoDTO> porFilial = new ArrayList<>();
    public List<ConsolidadoTipoDTO> consolidadoTipo = new ArrayList<>();
    public List<ItemRelatorioDTO> itens = new ArrayList<>();

    public static class MetaDTO {
        public String emitidoEm;
        public String usuario;
        public String criterioData;
        public String escopoFilial;
        public List<Integer> filiaisSolicitadas = new ArrayList<>();
        public List<Integer> filiaisPermitidas = new ArrayList<>();
    }

    public static class KpisDTO {
        public int qtdRecebidas;
        public BigDecimal valorRecebidas = BigDecimal.ZERO;
        public int qtdEmitidas;
        public BigDecimal valorEmitidas = BigDecimal.ZERO;
        public int qtdTotal;
        public BigDecimal valorOperacionalAtivo = BigDecimal.ZERO;
        public int qtdFinalizados;
        public int qtdPendentes;
        public int qtdCancelados;
        public BigDecimal valorCancelados = BigDecimal.ZERO;
        public int qtdSemFoto;
    }

    public static class FilialResumoDTO {
        public int idFilial;
        public String codigoOrigem;
        public String sigla;
        public String nome;
        public int qtdNotas;
        public int qtdItens;
        public BigDecimal valorAtivo = BigDecimal.ZERO;
        public int pendentes;
        public int cancelados;
    }

    public static class ConsolidadoTipoDTO {
        public String direcao;
        public String tipoCodigo;
        public String tipoDescricao;
        public String planejamentoSigla;
        public String planejamentoDescricao;
        public int qtdNotas;
        public int qtdItens;
        public BigDecimal valorAtivo = BigDecimal.ZERO;
    }

    public static class ItemRelatorioDTO {
        public long id;
        public int idFilial;
        public String filialSigla;
        public String tipoDescricao;
        public String direcao;
        public String planejamentoSigla;
        public String planejamentoDescricao;
        public String parceiroNome;
        public String numeroNota;
        public String pedidoCross;
        public String dataEmissao;
        public String dataRecebida;
        public String dataLancamento;
        public BigDecimal qtdItens = BigDecimal.ZERO;
        public BigDecimal valorTotal = BigDecimal.ZERO;
        public String usuarioOperacao;
        public String statusCodigo;
        public String statusDescricao;
        public int qtdAnexos;
    }
}
