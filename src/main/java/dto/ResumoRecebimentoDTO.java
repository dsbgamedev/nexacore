package dto;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

public class ResumoRecebimentoDTO {

    private int qtdRecebidas;
    private BigDecimal valorRecebidas = BigDecimal.ZERO;
    private int qtdEmitidas;
    private BigDecimal valorEmitidas = BigDecimal.ZERO;
    private int qtdGeral;
    private BigDecimal valorGeral = BigDecimal.ZERO;
    private int qtdPendentes;
    private BigDecimal valorPendentes = BigDecimal.ZERO;

    private String dataDiaria;
    private int qtdDia;
    private BigDecimal valorDia = BigDecimal.ZERO;

    private List<LinhaResumo> linhasTotal = new ArrayList<>();
    private List<LinhaResumo> linhasDia = new ArrayList<>();

    public static class LinhaResumo {
        private String tipoMovimentacao;
        private String direcao;
        private int qtdNotas;
        private BigDecimal qtdItens = BigDecimal.ZERO;
        private BigDecimal valorTotal = BigDecimal.ZERO;

        public String getTipoMovimentacao() { return tipoMovimentacao; }
        public void setTipoMovimentacao(String tipoMovimentacao) { this.tipoMovimentacao = tipoMovimentacao; }
        public String getDirecao() { return direcao; }
        public void setDirecao(String direcao) { this.direcao = direcao; }
        public int getQtdNotas() { return qtdNotas; }
        public void setQtdNotas(int qtdNotas) { this.qtdNotas = qtdNotas; }
        public BigDecimal getQtdItens() { return qtdItens; }
        public void setQtdItens(BigDecimal qtdItens) { this.qtdItens = qtdItens; }
        public BigDecimal getValorTotal() { return valorTotal; }
        public void setValorTotal(BigDecimal valorTotal) { this.valorTotal = valorTotal; }
    }

    public int getQtdRecebidas() { return qtdRecebidas; }
    public void setQtdRecebidas(int qtdRecebidas) { this.qtdRecebidas = qtdRecebidas; }
    public BigDecimal getValorRecebidas() { return valorRecebidas; }
    public void setValorRecebidas(BigDecimal valorRecebidas) { this.valorRecebidas = valorRecebidas; }
    public int getQtdEmitidas() { return qtdEmitidas; }
    public void setQtdEmitidas(int qtdEmitidas) { this.qtdEmitidas = qtdEmitidas; }
    public BigDecimal getValorEmitidas() { return valorEmitidas; }
    public void setValorEmitidas(BigDecimal valorEmitidas) { this.valorEmitidas = valorEmitidas; }
    public int getQtdGeral() { return qtdGeral; }
    public void setQtdGeral(int qtdGeral) { this.qtdGeral = qtdGeral; }
    public BigDecimal getValorGeral() { return valorGeral; }
    public void setValorGeral(BigDecimal valorGeral) { this.valorGeral = valorGeral; }
    public int getQtdPendentes() { return qtdPendentes; }
    public void setQtdPendentes(int qtdPendentes) { this.qtdPendentes = qtdPendentes; }
    public BigDecimal getValorPendentes() { return valorPendentes; }
    public void setValorPendentes(BigDecimal valorPendentes) { this.valorPendentes = valorPendentes; }
    public String getDataDiaria() { return dataDiaria; }
    public void setDataDiaria(String dataDiaria) { this.dataDiaria = dataDiaria; }
    public int getQtdDia() { return qtdDia; }
    public void setQtdDia(int qtdDia) { this.qtdDia = qtdDia; }
    public BigDecimal getValorDia() { return valorDia; }
    public void setValorDia(BigDecimal valorDia) { this.valorDia = valorDia; }
    public List<LinhaResumo> getLinhasTotal() { return linhasTotal; }
    public void setLinhasTotal(List<LinhaResumo> linhasTotal) { this.linhasTotal = linhasTotal; }
    public List<LinhaResumo> getLinhasDia() { return linhasDia; }
    public void setLinhasDia(List<LinhaResumo> linhasDia) { this.linhasDia = linhasDia; }
}