package model;

public class Planejamento {

    private Integer id;
    private String sigla;
    private String descricao;
    private Boolean ativo;

    public Planejamento() {
    }

    public Planejamento(Integer id, String sigla, String descricao, Boolean ativo) {
        this.id = id;
        this.sigla = sigla;
        this.descricao = descricao;
        this.ativo = ativo;
    }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public String getSigla() { return sigla; }
    public void setSigla(String sigla) { this.sigla = sigla; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
}
