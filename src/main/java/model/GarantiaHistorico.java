package model;

import java.time.LocalDateTime;

public class GarantiaHistorico {

    private Long id;
    private Long idGarantia;
    private LocalDateTime dataEvento;
    private String responsavel;
    private String descricaoCobranca;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getIdGarantia() { return idGarantia; }
    public void setIdGarantia(Long idGarantia) { this.idGarantia = idGarantia; }

    public LocalDateTime getDataEvento() { return dataEvento; }
    public void setDataEvento(LocalDateTime dataEvento) { this.dataEvento = dataEvento; }

    public String getResponsavel() { return responsavel; }
    public void setResponsavel(String responsavel) { this.responsavel = responsavel; }

    public String getDescricaoCobranca() { return descricaoCobranca; }
    public void setDescricaoCobranca(String descricaoCobranca) { this.descricaoCobranca = descricaoCobranca; }
}
