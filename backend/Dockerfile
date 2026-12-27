# Stage 1: Build the JAR using Maven and Java 25
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /app

# Copy pom.xml first to cache dependencies
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source code and package the application
COPY src src
RUN mvn clean package -DskipTests -B

# Stage 2: Lightweight Java 25 runtime image
FROM eclipse-temurin:25-jre
WORKDIR /app

# Copy the built Spring Boot JAR
COPY --from=build /app/target/*.jar app.jar

# Render/Koyeb injects PORT automatically (defaults to 8080 in application.yml)
EXPOSE 8080

# Cap heap memory for free-tier 512MB RAM containers
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]