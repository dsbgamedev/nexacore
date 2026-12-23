package model;

import java.math.BigDecimal;
import java.time.LocalDate;

public class RecebimentoMovimentacao {

    private Long id;
    private Integer idFilial;
    private Integer origemCodigo;
    private String sufixo;
    private Long idFornecedor;
    private String parceiroNome;

    private Integer idTipoMovimentacao;
    private String tipoCodigo;
    private String tipoDescricao;
    private String tipoMovimentacao;

 // <-- AQUI: substitui idPlanejamento, planejamentoSigla e planejamentoDescricao
    private Integer idPlanejamento;
    private Planejamento planejamento;
    
    private String direcao;

    private String numeroNota;
    private String pedidoCross;
    private LocalDate dataEmissao;
    private LocalDate dataRecebida;
    private LocalDate dataLancamento;
    private BigDecimal qtdItens;
    private BigDecimal valorTotal;

    private String responsavel;
    private String usuarioOperacao;
    private String finalizadoEm;

    private Integer idStatusRecebimento;
    private String statusCodigo;
    private String statusDescricao;
    private String statusEntrada;

    private String motivoPendencia;
    private String observacao;
    private Integer qtdAnexos;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Integer getIdFilial() { return idFilial; }
    public void setIdFilial(Integer idFilial) { this.idFilial = idFilial; }

    public Integer getOrigemCodigo() { return origemCodigo; }
    public void setOrigemCodigo(Integer origemCodigo) { this.origemCodigo = origemCodigo; }

    public String getSufixo() { return sufixo; }
    public void setSufixo(String sufixo) { this.sufixo = sufixo; }

    public Long getIdFornecedor() { return idFornecedor; }
    public void setIdFornecedor(Long idFornecedor) { this.idFornecedor = idFornecedor; }

    public String getParceiroNome() { return parceiroNome; }
    public void setParceiroNome(String parceiroNome) { this.parceiroNome = parceiroNome; }

    public Integer getIdTipoMovimentacao() { return idTipoMovimentacao; }
    public void setIdTipoMovimentacao(Integer idTipoMovimentacao) { this.idTipoMovimentacao = idTipoMovimentacao; }

    public String getTipoCodigo() { return tipoCodigo; }
    public void setTipoCodigo(String tipoCodigo) { this.tipoCodigo = tipoCodigo; }

    public String getTipoDescricao() { return tipoDescricao; }
    public void setTipoDescricao(String tipoDescricao) { this.tipoDescricao = tipoDescricao; }

    public String getTipoMovimentacao() { return tipoMovimentacao; }
    public void setTipoMovimentacao(String tipoMovimentacao) { this.tipoMovimentacao = tipoMovimentacao; }
    
    // <-- AQUI: getters/setters de idPlanejamento e planejamento
    public Integer getIdPlanejamento() { return idPlanejamento; }
    public void setIdPlanejamento(Integer idPlanejamento) { this.idPlanejamento = idPlanejamento; }

    public Planejamento getPlanejamento() { return planejamento; }
    public void setPlanejamento(Planejamento planejamento) { this.planejamento = planejamento; }

    public String getDirecao() { return direcao; }
    public void setDirecao(String direcao) { this.direcao = direcao; }

    public String getNumeroNota() { return numeroNota; }
    public void setNumeroNota(String numeroNota) { this.numeroNota = numeroNota; }

    public String getPedidoCross() { return pedidoCross; }
    public void setPedidoCross(String pedidoCross) { this.pedidoCross = pedidoCross; }

    public LocalDate getDataEmissao() { return dataEmissao; }
    public void setDataEmissao(LocalDate dataEmissao) { this.dataEmissao = dataEmissao; }

    public LocalDate getDataRecebida() { return dataRecebida; }
    public void setDataRecebida(LocalDate dataRecebida) { this.dataRecebida = dataRecebida; }

    public LocalDate getDataLancamento() { return dataLancamento; }
    public void setDataLancamento(LocalDate dataLancamento) { this.dataLancamento = dataLancamento; }

    public BigDecimal getQtdItens() { return qtdItens; }
    public void setQtdItens(BigDecimal qtdItens) { this.qtdItens = qtdItens; }

    public BigDecimal getValorTotal() { return valorTotal; }
    public void setValorTotal(BigDecimal valorTotal) { this.valorTotal = valorTotal; }

    public String getResponsavel() { return responsavel; }
    public void setResponsavel(String responsavel) { this.responsavel = responsavel; }

    public String getUsuarioOperacao() { return usuarioOperacao; }
    public void setUsuarioOperacao(String usuarioOperacao) { this.usuarioOperacao = usuarioOperacao; }

    public String getFinalizadoEm() { return finalizadoEm; }
    public void setFinalizadoEm(String finalizadoEm) { this.finalizadoEm = finalizadoEm; }

    public Integer getIdStatusRecebimento() { return idStatusRecebimento; }
    public void setIdStatusRecebimento(Integer idStatusRecebimento) { this.idStatusRecebimento = idStatusRecebimento; }

    public String getStatusCodigo() { return statusCodigo; }
    public void setStatusCodigo(String statusCodigo) { this.statusCodigo = statusCodigo; }

    public String getStatusDescricao() { return statusDescricao; }
    public void setStatusDescricao(String statusDescricao) { this.statusDescricao = statusDescricao; }

    public String getStatusEntrada() { return statusEntrada; }
    public void setStatusEntrada(String statusEntrada) { this.statusEntrada = statusEntrada; }

    public String getMotivoPendencia() { return motivoPendencia; }
    public void setMotivoPendencia(String motivoPendencia) { this.motivoPendencia = motivoPendencia; }

    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }

    public Integer getQtdAnexos() { return qtdAnexos; }
    public void setQtdAnexos(Integer qtdAnexos) { this.qtdAnexos = qtdAnexos; }
}