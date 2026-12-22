package com.krikbuzz.chat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * Finds abuse without outside help. It sees through the usual tricks, such as {@code f u c k}, {@code sh1t},
 * {@code fuuuck} and {@code f**k}. Whole words are compared, so innocent words that contain a rude one are fine.
 *
 * <p>Words like "stupid" are only abuse when aimed at someone: "you are stupid" is blocked, "stupid shot" is not.
 */
@Component
public class WordFilter {

    private static final String ENDINGS = "(?:s|es|ed|er|ers|ing|in|y|z)?";
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern SEPARATORS = Pattern.compile("[^a-z0-9@$!|*]+");
    private static final Pattern AIMED_INSULT = Pattern.compile(
            "\\b(?:you|u|ur|your|youre|yours|yourself)\\b(?: \\w+){0,4}? "
                    + "(?:stupid|dumb|dumbass|loser|losers|useless|worthless|pathetic|trash|garbage|clown|clowns"
                    + "|fool|fools|ugly|disgusting|pig|dog|scum|vermin|filth|nobody)\\b"
                    + "|\\b(?:stupid|dumb|useless|worthless|pathetic|ugly|disgusting) (?:\\w+ )?(?:you|u)\\b");
    private static final Pattern THREAT = Pattern.compile(
            "\\b(?:kill|murder|rape|stab|hang) (?:you|u|ya|yourself|urself|your family|ur family)\\b"
                    + "|\\bgo (?:and )?(?:die|kill yourself|hang yourself)\\b"
                    + "|\\b(?:hope|wish) (?:you|u) (?:die|get killed)\\b"
                    + "|\\b(?:drop dead|end your life)\\b");

    private final List<String> terms;
    private final Pattern blocked;

    public WordFilter() {
        this.terms = readTerms();
        this.blocked = Pattern.compile(terms.stream().map(WordFilter::stretchable)
                .collect(Collectors.joining("|", "(?:", ")")) + ENDINGS);
    }

    public boolean isAbusive(String text) {
        String plain = MARKS.matcher(Normalizer.normalize(text, Normalizer.Form.NFKD)).replaceAll("")
                .toLowerCase(Locale.ROOT).replaceAll("['\u2019`]", "");
        List<String> words = new ArrayList<>();
        for (String word : SEPARATORS.split(plain)) {
            if (!word.isEmpty()) {
                words.add(word);
            }
        }
        for (String word : joinSpelledOut(words)) {
            if (blocked.matcher(lettersOnly(word)).matches() || isMaskedTerm(word)) {
                return true;
            }
        }
        String sentence = words.stream().map(WordFilter::lettersOnly).filter(word -> !word.isEmpty())
                .collect(Collectors.joining(" "));
        return AIMED_INSULT.matcher(sentence).find() || THREAT.matcher(sentence).find();
    }

    /** Adds "fuck" to the words when it was written as "f u c k" or "f.u.c.k". */
    private static List<String> joinSpelledOut(List<String> words) {
        List<String> all = new ArrayList<>(words);
        StringBuilder letters = new StringBuilder();
        for (String word : words) {
            if (word.length() == 1) {
                letters.append(word);
            } else {
                addIfWord(all, letters);
            }
        }
        addIfWord(all, letters);
        return all;
    }

    private static void addIfWord(List<String> words, StringBuilder letters) {
        if (letters.length() >= 3) {
            words.add(letters.toString());
        }
        letters.setLength(0);
    }

    /** Turns look-alike characters into letters, but leaves plain numbers such as "146" alone. */
    private static String lettersOnly(String word) {
        String trimmed = word.replaceAll("^[!|*]+|[!|*]+$", "");
        if (trimmed.chars().noneMatch(Character::isLetter)) {
            return trimmed;
        }
        return trimmed.replace('@', 'a').replace('4', 'a').replace('3', 'e').replace('1', 'i').replace('!', 'i')
                .replace('|', 'i').replace('0', 'o').replace('5', 's').replace('$', 's').replace('7', 't');
    }

    /** Whether a word such as "f**k" or "b****" can only be read as a blocked one. */
    private boolean isMaskedTerm(String word) {
        if (!word.contains("**") && !word.matches(".*[a-z]\\*[a-z].*")) {
            return false;
        }
        Pattern shape = Pattern.compile(word.replaceAll("[^a-z*]", "").replace("*", "[a-z]") + ENDINGS);
        return word.chars().anyMatch(Character::isLetter)
                && terms.stream().anyMatch(term -> shape.matcher(term).matches());
    }

    /** "bitch" becomes b+i+t+c+h+. A doubled letter has to stay doubled, so that Niger is not a slur. */
    private static String stretchable(String term) {
        StringBuilder pattern = new StringBuilder();
        for (int i = 0; i < term.length(); ) {
            int end = i;
            while (end < term.length() && term.charAt(end) == term.charAt(i)) {
                end++;
            }
            pattern.append(term.charAt(i)).append('{').append(end - i).append(",}");
            i = end;
        }
        return pattern.toString();
    }

    private static List<String> readTerms() {
        try {
            return new ClassPathResource("moderation/blocked-terms.txt")
                    .getContentAsString(StandardCharsets.UTF_8).lines()
                    .map(String::strip)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("The list of blocked words is missing", e);
        }
    }
}
