package com.spentra.backend.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.spentra.backend.model.entity.Category;
import com.spentra.backend.model.entity.Expense;
import com.spentra.backend.model.entity.User;
import com.spentra.backend.model.enums.TransactionType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

@DataJpaTest
class ExpenseRepositoryTest {

    @Autowired
    private ExpenseRepository expenseRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private CategoryRepository categoryRepository;

    private final LocalDate day = LocalDate.of(2026, 6, 10);

    private User user() {
        User user = new User();
        user.setEmail("money@example.com");
        user.setName("Money");
        return userRepository.save(user);
    }

    private Expense expense(User user, Category category, String amount) {
        Expense expense = new Expense();
        expense.setTitle("t");
        expense.setUser(user);
        expense.setCategory(category);
        expense.setAmount(new BigDecimal(amount));
        expense.setType(TransactionType.EXPENSE);
        expense.setTransactionDate(day);
        return expenseRepository.save(expense);
    }

    @Test
    void calculateTotalSpent_sumsDecimalsExactly() {
        User user = user();
        Category food = new Category();
        food.setName("Food");
        food.setUser(user);
        food = categoryRepository.save(food);
        expense(user, food, "0.10");
        expense(user, food, "0.20");

        BigDecimal total = expenseRepository.calculateTotalSpent(
                user.getId(), TransactionType.EXPENSE, food, day, day);

        assertEquals(0, new BigDecimal("0.30").compareTo(total));
    }

    @Test
    void calculateTotalSpent_returnsZeroWhenNothingMatches() {
        User user = user();
        Category empty = new Category();
        empty.setName("Empty");
        empty.setUser(user);
        empty = categoryRepository.save(empty);

        BigDecimal total = expenseRepository.calculateTotalSpent(
                user.getId(), TransactionType.EXPENSE, empty, day, day);

        assertEquals(0, BigDecimal.ZERO.compareTo(total));
    }

    @Test
    void calculateTotalSpentByCategory_groupsExactSums() {
        User user = user();
        Category food = new Category();
        food.setName("Food");
        food.setUser(user);
        food = categoryRepository.save(food);
        expense(user, food, "19.99");
        expense(user, food, "0.01");

        List<Object[]> rows = expenseRepository.calculateTotalSpentByCategory(
                user.getId(), TransactionType.EXPENSE, day, day);

        assertEquals(1, rows.size());
        assertEquals(0, new BigDecimal("20.00").compareTo((BigDecimal) rows.get(0)[1]));
    }
}
