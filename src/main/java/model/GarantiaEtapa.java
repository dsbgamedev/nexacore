package model;

public class GarantiaEtapa {

    private Integer id;
    private String codigo;
    private String descricao;
    private Integer ordem;
    private Boolean finalizadora;
    private Boolean ativo;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public String getCodigo() { return codigo; }
    public void setCodigo(String codigo) { this.codigo = codigo; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public Integer getOrdem() { return ordem; }
    public void setOrdem(Integer ordem) { this.ordem = ordem; }

    public Boolean getFinalizadora() { return finalizadora; }
    public void setFinalizadora(Boolean finalizadora) { this.finalizadora = finalizadora; }

    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
}