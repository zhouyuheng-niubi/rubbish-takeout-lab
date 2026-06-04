package com.yanjiang.rubbish;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * 资阳市雁江区城镇垃圾处置体系建设信息化系统 — 后端主程序
 */
@SpringBootApplication
@MapperScan("com.yanjiang.rubbish.mapper")
@EnableScheduling
public class RubbishApplication {

    public static void main(String[] args) {
        SpringApplication.run(RubbishApplication.class, args);
        System.out.println("""
                =========================================================
                  资阳市雁江区城镇垃圾处置体系建设信息化系统 启动成功
                  API文档地址: http://localhost:8080/api/doc.html
                  版本: v1.0.0  环境: 开发
                =========================================================
                """);
    }
}
