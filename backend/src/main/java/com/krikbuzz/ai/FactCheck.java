package com.krikbuzz.ai;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Checks generated text against the facts it was given. The model may choose the words, but every number, player and
 * milestone has to come from the match data.
 */
final class FactCheck {

    private static final Pattern NUMBER = Pattern.compile("\\d+(?:\\.\\d+)?");
    private static final Pattern MILESTONE = Pattern.compile(
            "\\b(fifty|half[- ]century|century|hundred|hat[- ]trick|maiden|duck|record)\\b");

    private FactCheck() {
    }

    /**
     * @param names surnames of everyone in the match
     */
    static boolean passes(String text, List<String> facts, List<String> names) {
        String known = String.join("\n", facts).toLowerCase(Locale.ROOT);
        String claim = text.toLowerCase(Locale.ROOT);
        return numbersIn(known).containsAll(numbersIn(claim))
                && allFound(MILESTONE, claim, known)
                && names.stream().map(name -> name.toLowerCase(Locale.ROOT))
                        .filter(name -> containsWord(claim, name))
                        .allMatch(name -> containsWord(known, name));
    }

    private static Set<String> numbersIn(String text) {
        Set<String> numbers = new HashSet<>();
        Matcher matcher = NUMBER.matcher(text);
        while (matcher.find()) {
            String number = matcher.group();
            // "8.60" and "8.6" are the same number.
            numbers.add(number.contains(".") ? number.replaceAll("0+$", "").replaceAll("\\.$", "") : number);
        }
        return numbers;
    }

    private static boolean allFound(Pattern pattern, String claim, String known) {
        Matcher matcher = pattern.matcher(claim);
        while (matcher.find()) {
            if (!known.contains(matcher.group())) {
                return false;
            }
        }
        return true;
    }

    private static boolean containsWord(String text, String word) {
        return Pattern.compile("\\b" + Pattern.quote(word) + "\\b").matcher(text).find();
    }
}
