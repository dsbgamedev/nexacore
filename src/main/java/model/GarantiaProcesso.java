package model;

import java.time.LocalDate;

public class GarantiaProcesso {

    private Long id;
    private Integer idFilial;
    private Integer numeroRef;

    private Integer idPlanejamento;
    private Planejamento planejamento;

    private Integer idEtapa;
    private GarantiaEtapa etapa;

    private Integer idSla;
    private String codigoSla;

    private String fornecedor;
    private String cliente;
    private String nfTicket;
    private String etapaAtual;
    private String statusAtual;
    private String proximaAcao;
    private String responsavel;

    private LocalDate dataEntrega;
    private LocalDate ultimaAtualizacao;
    private String tipoEncerramento;
    private String situacaoRegistro;
    private String observacaoFixa;

    // Campos calculados automaticamente na consulta SQL
    private Integer diasSemAtualizacao;
    private String slaStatus; // CONCLUIDO, SEM_DATA, URGENTE_15, NO_PRAZO

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Integer getIdFilial() { return idFilial; }
    public void setIdFilial(Integer idFilial) { this.idFilial = idFilial; }

    public Integer getNumeroRef() { return numeroRef; }
    public void setNumeroRef(Integer numeroRef) { this.numeroRef = numeroRef; }

    public Integer getIdPlanejamento() { return idPlanejamento; }
    public void setIdPlanejamento(Integer idPlanejamento) { this.idPlanejamento = idPlanejamento; }

    public Planejamento getPlanejamento() { return planejamento; }
    public void setPlanejamento(Planejamento planejamento) { this.planejamento = planejamento; }

    public Integer getIdEtapa() { return idEtapa; }
    public void setIdEtapa(Integer idEtapa) { this.idEtapa = idEtapa; }

    public GarantiaEtapa getEtapa() { return etapa; }
    public void setEtapa(GarantiaEtapa etapa) { this.etapa = etapa; }

    public Integer getIdSla() { return idSla; }
    public void setIdSla(Integer idSla) { this.idSla = idSla; }

    public String getCodigoSla() { return codigoSla; }
    public void setCodigoSla(String codigoSla) { this.codigoSla = codigoSla; }

    public String getFornecedor() { return fornecedor; }
    public void setFornecedor(String fornecedor) { this.fornecedor = fornecedor; }

    public String getCliente() { return cliente; }
    public void setCliente(String cliente) { this.cliente = cliente; }

    public String getNfTicket() { return nfTicket; }
    public void setNfTicket(String nfTicket) { this.nfTicket = nfTicket; }

    public String getEtapaAtual() { return etapaAtual; }
    public void setEtapaAtual(String etapaAtual) { this.etapaAtual = etapaAtual; }

    public String getStatusAtual() { return statusAtual; }
    public void setStatusAtual(String statusAtual) { this.statusAtual = statusAtual; }

    public String getProximaAcao() { return proximaAcao; }
    public void setProximaAcao(String proximaAcao) { this.proximaAcao = proximaAcao; }

    public String getResponsavel() { return responsavel; }
    public void setResponsavel(String responsavel) { this.responsavel = responsavel; }

    public LocalDate getDataEntrega() { return dataEntrega; }
    public void setDataEntrega(LocalDate dataEntrega) { this.dataEntrega = dataEntrega; }

    public LocalDate getUltimaAtualizacao() { return ultimaAtualizacao; }
    public void setUltimaAtualizacao(LocalDate ultimaAtualizacao) { this.ultimaAtualizacao = ultimaAtualizacao; }

    public String getTipoEncerramento() { return tipoEncerramento; }
    public void setTipoEncerramento(String tipoEncerramento) { this.tipoEncerramento = tipoEncerramento; }

    public String getSituacaoRegistro() { return situacaoRegistro; }
    public void setSituacaoRegistro(String situacaoRegistro) { this.situacaoRegistro = situacaoRegistro; }

    public String getObservacaoFixa() { return observacaoFixa; }
    public void setObservacaoFixa(String observacaoFixa) { this.observacaoFixa = observacaoFixa; }

    public Integer getDiasSemAtualizacao() { return diasSemAtualizacao; }
    public void setDiasSemAtualizacao(Integer diasSemAtualizacao) { this.diasSemAtualizacao = diasSemAtualizacao; }

    public String getSlaStatus() { return slaStatus; }
    public void setSlaStatus(String slaStatus) { this.slaStatus = slaStatus; }
}